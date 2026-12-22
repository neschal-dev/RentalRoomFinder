import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and } from '@prisma/orm-postgres/orm-client';
import type { LocalUser } from '../auth/types/local-user.type.js';
import { notify } from '../notifications/notify.js';
import { db } from '../prisma/db.js';
import {
  AUTO_HIDDEN_REASON,
  REPORT_HIDE_THRESHOLD,
} from './moderation.constants.js';

@Injectable()
export class ReportsService {
  // A signed-in person reports a live listing. When enough different people have reported it
  // (and no admin has dismissed those reports), it is hidden until an admin decides.
  async report(user: LocalUser, listingId: string, reason: string) {
    const now = Temporal.Now.instant();
    const listing = await db.orm.public.Listing.where((l) =>
      and(l.id.eq(listingId), l.status.eq('active'), l.expiresAt.gt(now)),
    ).first();
    if (!listing) throw new NotFoundException('Listing not found');
    if (listing.ownerId === user.id) {
      throw new BadRequestException('You cannot report your own listing');
    }

    try {
      await db.orm.public.Report.create({
        listingId,
        reporterId: user.id,
        reason: reason as never,
      });
    } catch {
      // The same person cannot report the same listing twice (unique pair in the table).
      throw new ConflictException('You have already reported this listing');
    }

    const open = await openReportCount(listingId);
    const hidden = open >= REPORT_HIDE_THRESHOLD;
    if (hidden) {
      await db.orm.public.Listing.where({
        id: listingId,
        status: 'active',
      }).update({
        status: 'hidden',
        hiddenReason: AUTO_HIDDEN_REASON,
      });
      // Only the report that reaches the limit gets here: after it the listing is not live,
      // so nobody else can report it.
      await notify(listing.ownerId, {
        title: `Your listing "${listing.title}" is hidden for now`,
        body: AUTO_HIDDEN_REASON,
        listingId,
      });
    }
    return { reported: true };
  }
}

// How many different people have reported this listing, not counting reports an admin dismissed.
export async function openReportCount(listingId: string): Promise<number> {
  const { n } = await db.orm.public.Report.where((r) =>
    and(r.listingId.eq(listingId), r.dismissedAt.isNull()),
  ).aggregate((a) => ({ n: a.count() }));
  return n;
}
