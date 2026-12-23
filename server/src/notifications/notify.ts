import { Logger } from '@nestjs/common';
import { db } from '../prisma/db.js';

// Leaves a message for one person. Called by whatever did something to their things.
// A message that cannot be saved is written to the server log and nothing more: the action
// it reports has already happened, and must still be recorded in the admin log.
export async function notify(
  userId: string,
  message: { title: string; body?: string; listingId?: string },
): Promise<void> {
  try {
    await db.orm.public.Notification.create({
      userId,
      title: message.title,
      body: message.body ?? null,
      listingId: message.listingId ?? null,
    });
  } catch (error) {
    new Logger('notify').error(
      `Could not save a notification: ${String(error)}`,
    );
  }
}
