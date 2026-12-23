import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and } from '@prisma/orm-postgres/orm-client';
import type { LocalUser } from '../auth/types/local-user.type.js';
import { notify } from '../notifications/notify.js';
import { db } from '../prisma/db.js';
import { ProfileService } from '../profiles/profile.service.js';
import { BAN_HIDDEN_REASON } from './moderation.constants.js';
import { openReportCount } from './reports.service.js';

const DEFAULT_PAGE_SIZE = 20;

// Removed by an admin. A listing its owner deleted is also "removed", but has no reason.
const removedByAdmin = () =>
  db.orm.public.Listing.where((l) =>
    and(l.status.eq('removed'), l.hiddenReason.isNotNull()),
  );

@Injectable()
export class AdminService {
  constructor(
    @Inject(ProfileService) private readonly profiles: ProfileService,
  ) {}

  // ---- Helpers -------------------------------------------------------------

  // Saves who did what, when and why. Every admin action calls this.
  private async log(
    admin: LocalUser,
    action: string,
    targetType: 'listing' | 'user',
    targetId: string,
    reason?: string,
  ) {
    await db.orm.public.AdminAction.create({
      adminId: admin.id,
      action,
      targetType,
      targetId,
      reason: reason ?? null,
    });
  }

  private async listing(id: string) {
    const listing = await db.orm.public.Listing.where({ id }).first();
    if (!listing) throw new NotFoundException('Listing not found');
    return listing;
  }

  private summary(l: {
    id: string;
    title: string;
    area: string;
    city: string;
    propertyType: string;
    rentPrice: number;
    status: string;
    hiddenReason: string | null;
    ownerId: string;
  }) {
    return {
      id: l.id,
      title: l.title,
      area: l.area,
      city: l.city,
      propertyType: l.propertyType,
      rentPrice: l.rentPrice,
      status: l.status,
      hiddenReason: l.hiddenReason,
      ownerId: l.ownerId,
    };
  }

  // ---- Overview ------------------------------------------------------------

  async overview() {
    const count = async (q: {
      aggregate: (
        f: (a: { count: () => unknown }) => { n: unknown },
      ) => Promise<{ n: number }>;
    }) => (await q.aggregate((a) => ({ n: a.count() }))).n;
    const [users, banned, active, hidden, removed] = await Promise.all([
      count(db.orm.public.User.where((u) => u.id.isNotNull()) as never),
      count(db.orm.public.User.where((u) => u.bannedAt.isNotNull()) as never),
      count(db.orm.public.Listing.where({ status: 'active' }) as never),
      count(db.orm.public.Listing.where({ status: 'hidden' }) as never),
      count(removedByAdmin() as never),
    ]);
    const reported = (await this.reportQueue()).length;
    return {
      users,
      bannedUsers: banned,
      activeListings: active,
      hiddenListings: hidden,
      removedListings: removed,
      reportedListings: reported,
    };
  }

  // ---- Reports -------------------------------------------------------------

  // Listings with reports nobody has looked at yet, the most reported first.
  async reportQueue() {
    const reports = await db.orm.public.Report.where((r) =>
      r.dismissedAt.isNull(),
    ).all();
    const byListing = new Map<
      string,
      { count: number; reasons: Record<string, number>; latest: string }
    >();
    for (const r of reports) {
      const entry = byListing.get(r.listingId) ?? {
        count: 0,
        reasons: {},
        latest: '',
      };
      entry.count += 1;
      entry.reasons[r.reason] = (entry.reasons[r.reason] ?? 0) + 1;
      const at = String(r.createdAt);
      if (at > entry.latest) entry.latest = at;
      byListing.set(r.listingId, entry);
    }

    const rows = await Promise.all(
      [...byListing.entries()].map(async ([listingId, info]) => {
        const listing = await db.orm.public.Listing.where({
          id: listingId,
        }).first();
        return listing ? { listing: this.summary(listing), ...info } : null;
      }),
    );
    return rows
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .sort((a, b) => b.count - a.count || b.latest.localeCompare(a.latest));
  }

  // The admin looked and the listing is fine: the reports stop counting, and a listing that was
  // hidden by them goes live again.
  async keep(admin: LocalUser, id: string, note?: string) {
    const listing = await this.listing(id);
    await db.orm.public.Report.where((r) =>
      and(r.listingId.eq(id), r.dismissedAt.isNull()),
    ).updateAll({ dismissedAt: Temporal.Now.instant() });
    if (listing.status === 'hidden') {
      await db.orm.public.Listing.where({ id }).update({
        status: 'active',
        hiddenReason: null,
      });
      // The owner is only told when something changed for them.
      await notify(listing.ownerId, {
        title: `Your listing "${listing.title}" is live again`,
        body: 'An admin checked the reports and kept it.',
        listingId: id,
      });
    }
    await this.log(admin, 'keep_listing', 'listing', id, note);
    return { ok: true };
  }

  // ---- Listings ------------------------------------------------------------

  async listings(
    status: string | undefined,
    page = 1,
    pageSize = DEFAULT_PAGE_SIZE,
  ) {
    const base =
      status === 'removed'
        ? removedByAdmin()
        : status
          ? db.orm.public.Listing.where({ status: status as never })
          : db.orm.public.Listing.where((l) => l.id.isNotNull());
    const { n } = await base.aggregate((a) => ({ n: a.count() }));
    const rows = await base
      .orderBy((l) => l.createdAt.desc())
      .limit(pageSize)
      .offset((page - 1) * pageSize)
      .all();
    return {
      items: await Promise.all(
        rows.map(async (l) => ({
          ...this.summary(l),
          owner: (await this.profiles.get(l.ownerId)).name,
          reports: await openReportCount(l.id),
        })),
      ),
      total: n,
      page,
      totalPages: Math.max(1, Math.ceil(n / pageSize)),
    };
  }

  async hide(admin: LocalUser, id: string, reason: string) {
    const listing = await this.listing(id);
    if (listing.status === 'removed')
      throw new BadRequestException('Already removed');
    await db.orm.public.Listing.where({ id }).update({
      status: 'hidden',
      hiddenReason: reason,
    });
    await notify(listing.ownerId, {
      title: `An admin hid your listing "${listing.title}"`,
      body: reason,
      listingId: id,
    });
    await this.log(admin, 'hide_listing', 'listing', id, reason);
    return { ok: true };
  }

  async remove(admin: LocalUser, id: string, reason: string) {
    const listing = await this.listing(id);
    await db.orm.public.Listing.where({ id }).update({
      status: 'removed',
      hiddenReason: reason,
    });
    await notify(listing.ownerId, {
      title: `An admin removed your listing "${listing.title}"`,
      body: reason,
      listingId: id,
    });
    await this.log(admin, 'remove_listing', 'listing', id, reason);
    return { ok: true };
  }

  // Puts a hidden or removed listing back online, and ends the reports against it.
  async restore(admin: LocalUser, id: string) {
    const listing = await this.listing(id);
    if (listing.status === 'active')
      throw new BadRequestException('Already live');
    // Deleted by its owner (no admin reason): not the admin's to bring back.
    if (listing.status === 'removed' && !listing.hiddenReason)
      throw new BadRequestException('The owner deleted this listing');
    await db.orm.public.Listing.where({ id }).update({
      status: 'active',
      hiddenReason: null,
    });
    await db.orm.public.Report.where((r) =>
      and(r.listingId.eq(id), r.dismissedAt.isNull()),
    ).updateAll({ dismissedAt: Temporal.Now.instant() });
    await notify(listing.ownerId, {
      title: `Your listing "${listing.title}" is live again`,
      body: 'An admin restored it.',
      listingId: id,
    });
    await this.log(admin, 'restore_listing', 'listing', id);
    return { ok: true };
  }

  // ---- Users ---------------------------------------------------------------

  async users(
    bannedOnly: boolean | undefined,
    page = 1,
    pageSize = DEFAULT_PAGE_SIZE,
  ) {
    const base = bannedOnly
      ? db.orm.public.User.where((u) => u.bannedAt.isNotNull())
      : db.orm.public.User.where((u) => u.id.isNotNull());
    const { n } = await base.aggregate((a) => ({ n: a.count() }));
    const rows = await base
      .orderBy((u) => u.createdAt.desc())
      .limit(pageSize)
      .offset((page - 1) * pageSize)
      .all();
    return {
      items: await Promise.all(
        rows.map(async (u) => {
          const profile = await this.profiles.get(u.id);
          const { listings } = await db.orm.public.Listing.where({
            ownerId: u.id,
          }).aggregate((a) => ({ listings: a.count() }));
          return {
            id: u.id,
            name: profile.name,
            imageUrl: profile.imageUrl,
            role: u.role,
            joinedAt: String(u.createdAt),
            listings,
            banned: u.bannedAt !== null,
            banReason: u.banReason,
          };
        }),
      ),
      total: n,
      page,
      totalPages: Math.max(1, Math.ceil(n / pageSize)),
    };
  }

  private async target(admin: LocalUser, id: string) {
    const user = await db.orm.public.User.where({ id }).first();
    if (!user) throw new NotFoundException('User not found');
    if (user.id === admin.id)
      throw new BadRequestException('You cannot ban yourself');
    if (user.role === 'admin')
      throw new BadRequestException('You cannot ban an admin');
    return user;
  }

  // Suspends an account: it cannot sign in to our API, and its live listings are hidden.
  async ban(admin: LocalUser, id: string, reason: string) {
    await this.target(admin, id);
    await db.orm.public.User.where({ id }).update({
      bannedAt: Temporal.Now.instant(),
      banReason: reason,
    });
    await db.orm.public.Listing.where({
      ownerId: id,
      status: 'active',
    }).updateAll({
      status: 'hidden',
      hiddenReason: BAN_HIDDEN_REASON,
    });
    await this.log(admin, 'ban_user', 'user', id, reason);
    return { ok: true };
  }

  // Lifts the ban and puts back only the listings that the ban itself had hidden.
  async unban(admin: LocalUser, id: string) {
    await this.target(admin, id);
    await db.orm.public.User.where({ id }).update({
      bannedAt: null,
      banReason: null,
    });
    await db.orm.public.Listing.where({
      ownerId: id,
      status: 'hidden',
      hiddenReason: BAN_HIDDEN_REASON,
    }).updateAll({ status: 'active', hiddenReason: null });
    await notify(id, {
      title: 'Your suspension was lifted',
      body: 'You can post and message again.',
    });
    await this.log(admin, 'unban_user', 'user', id);
    return { ok: true };
  }

  // ---- Activity log --------------------------------------------------------

  async activity(limit = 50) {
    const rows = await db.orm.public.AdminAction.orderBy((a) =>
      a.createdAt.desc(),
    )
      .limit(limit)
      .all();
    // Only the newest action on a thing can be undone: older ones are already history.
    const seen = new Set<string>();
    const latest = rows.map((a) => {
      const first = !seen.has(a.targetId);
      seen.add(a.targetId);
      return first;
    });
    return Promise.all(
      rows.map(async (a, i) => ({
        id: a.id,
        admin: (await this.profiles.get(a.adminId)).name,
        action: a.action,
        targetType: a.targetType,
        targetId: a.targetId,
        reason: a.reason,
        createdAt: String(a.createdAt),
        ...(await this.targetOf(
          a.action,
          a.targetType,
          a.targetId,
          latest[i]!,
        )),
      })),
    );
  }

  // What an action was done to, and whether it is still in force, so the log can offer "Undo".
  private async targetOf(
    action: string,
    type: string,
    id: string,
    latest: boolean,
  ) {
    if (type === 'user') {
      const user = await db.orm.public.User.where({ id }).first();
      return {
        targetName: (await this.profiles.get(id)).name,
        canUndo: latest && action === 'ban_user' && !!user?.bannedAt,
      };
    }
    const listing = await db.orm.public.Listing.where({ id }).first();
    const stillDown =
      (action === 'hide_listing' && listing?.status === 'hidden') ||
      (action === 'remove_listing' &&
        listing?.status === 'removed' &&
        !!listing.hiddenReason);
    return {
      targetName: listing?.title ?? 'A listing that is gone',
      canUndo: latest && stillDown,
    };
  }
}
