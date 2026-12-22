import { db } from '../prisma/db.js';

// Leaves a message for one person. Called by whatever did something to their things.
export async function notify(
  userId: string,
  message: { title: string; body?: string; listingId?: string },
): Promise<void> {
  await db.orm.public.Notification.create({
    userId,
    title: message.title,
    body: message.body ?? null,
    listingId: message.listingId ?? null,
  });
}
