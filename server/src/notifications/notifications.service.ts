import { Injectable, NotFoundException } from '@nestjs/common';
import { and } from '@prisma/orm-postgres/orm-client';
import type { LocalUser } from '../auth/types/local-user.type.js';
import { db } from '../prisma/db.js';

const NEWEST = 50;

// The first photo of a listing, shown as the small picture beside its news.
async function coverOf(listingId: string): Promise<string | null> {
  const photo = await db.orm.public.ListingMedia.where({
    listingId,
    mediaType: 'image',
  })
    .orderBy((m) => m.sortOrder.asc())
    .first();
  return photo?.url ?? null;
}

@Injectable()
export class NotificationsService {
  // The person's newest notifications.
  async list(user: LocalUser) {
    const rows = await db.orm.public.Notification.where({ userId: user.id })
      .orderBy((n) => n.createdAt.desc())
      .limit(NEWEST)
      .all();
    return Promise.all(
      rows.map(async (n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        listingId: n.listingId,
        imageUrl: n.listingId ? await coverOf(n.listingId) : null,
        createdAt: String(n.createdAt),
        read: n.readAt !== null,
      })),
    );
  }

  // Deletes one of the person's own notifications. Someone else's id counts as not found.
  async remove(user: LocalUser, id: string) {
    const mine = { id, userId: user.id };
    if (!(await db.orm.public.Notification.where(mine).first())) {
      throw new NotFoundException('Notification not found');
    }
    await db.orm.public.Notification.where(mine).deleteAll();
    return { ok: true };
  }

  // How many they have not seen yet, for the number in the sidebar.
  async unread(user: LocalUser) {
    const { n } = await db.orm.public.Notification.where((x) =>
      and(x.userId.eq(user.id), x.readAt.isNull()),
    ).aggregate((a) => ({ n: a.count() }));
    return { unread: n };
  }

  async markAllRead(user: LocalUser) {
    await db.orm.public.Notification.where((x) =>
      and(x.userId.eq(user.id), x.readAt.isNull()),
    ).updateAll({ readAt: Temporal.Now.instant() });
    return { ok: true };
  }
}
