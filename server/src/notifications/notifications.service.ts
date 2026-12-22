import { Injectable } from '@nestjs/common';
import { and } from '@prisma/orm-postgres/orm-client';
import type { LocalUser } from '../auth/types/local-user.type.js';
import { db } from '../prisma/db.js';

const NEWEST = 50;

@Injectable()
export class NotificationsService {
  // The person's newest notifications.
  async list(user: LocalUser) {
    const rows = await db.orm.public.Notification.where({ userId: user.id })
      .orderBy((n) => n.createdAt.desc())
      .limit(NEWEST)
      .all();
    return rows.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      listingId: n.listingId,
      createdAt: String(n.createdAt),
      read: n.readAt !== null,
    }));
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
