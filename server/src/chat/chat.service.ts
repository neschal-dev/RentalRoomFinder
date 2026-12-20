import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, or } from '@prisma/orm-postgres/orm-client';
import type { LocalUser } from '../auth/types/local-user.type.js';
import { db } from '../prisma/db.js';
import { ProfileService } from '../profiles/profile.service.js';

const INBOX_LIMIT = 50;
const THREAD_LIMIT = 300; // newest messages returned for one thread
const MESSAGES_PER_MINUTE = 20; // spam control: we have no payment or phone check

@Injectable()
export class ChatService {
  constructor(
    @Inject(ProfileService) private readonly profiles: ProfileService,
  ) {}

  private readonly sent = new Map<string, number[]>(); // user id -> times of recent messages

  // Throws 429 when this user has sent too many messages in the last minute.
  private checkRate(userId: string) {
    const now = Date.now();
    const recent = (this.sent.get(userId) ?? []).filter(
      (t) => now - t < 60_000,
    );
    if (recent.length >= MESSAGES_PER_MINUTE) {
      throw new HttpException(
        'You are sending messages too fast. Wait a moment.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    recent.push(now);
    this.sent.set(userId, recent);
    if (this.sent.size > 5000) this.sent.clear();
  }

  // The first photo of a listing, shown as the picture of the thread.
  private async cover(listingId: string): Promise<string | null> {
    const media = await db.orm.public.ListingMedia.where({
      listingId,
      mediaType: 'image',
    })
      .orderBy((m) => m.sortOrder.asc())
      .first();
    return media?.url ?? null;
  }

  // The other person in a thread, seen from `viewerId`: their name and profile picture.
  private other(c: { tenantId: string; ownerId: string }, viewerId: string) {
    return this.profiles.get(c.ownerId === viewerId ? c.tenantId : c.ownerId);
  }

  // The thread, if this user is the tenant or the owner of it. Anyone else gets a 404, the same
  // answer as for a thread that does not exist, so ids cannot be probed.
  private async mine(user: LocalUser, id: string) {
    const conversation = await db.orm.public.Conversation.where({ id }).first();
    if (
      !conversation ||
      (conversation.tenantId !== user.id && conversation.ownerId !== user.id)
    ) {
      throw new NotFoundException('Conversation not found');
    }
    return conversation;
  }

  private async addMessage(
    conversationId: string,
    senderId: string,
    body: string,
  ) {
    const message = await db.orm.public.Message.create({
      conversationId,
      senderId,
      body,
    });
    await db.orm.public.Conversation.where({ id: conversationId }).update({
      lastMessageAt: Temporal.Now.instant(),
    });
    return message;
  }

  // A tenant writes to the owner of a room. The first time this makes the thread; after that the
  // same thread is reused, so a tenant has one thread per room.
  async start(user: LocalUser, listingId: string, body: string) {
    const now = Temporal.Now.instant();
    const listing = await db.orm.public.Listing.where((l) =>
      and(l.id.eq(listingId), l.status.eq('active'), l.expiresAt.gt(now)),
    ).first();
    if (!listing) throw new NotFoundException('Listing not found');
    if (listing.ownerId === user.id) {
      throw new BadRequestException('This is your own listing');
    }
    this.checkRate(user.id);

    let conversation = await db.orm.public.Conversation.where({
      listingId,
      tenantId: user.id,
    }).first();
    if (!conversation) {
      try {
        conversation = await db.orm.public.Conversation.create({
          listingId,
          tenantId: user.id,
          ownerId: listing.ownerId,
        });
      } catch {
        // Two taps at once: the other request made it first. Use that thread.
        conversation = await db.orm.public.Conversation.where({
          listingId,
          tenantId: user.id,
        }).first();
        if (!conversation)
          throw new BadRequestException('Could not start the chat');
      }
    }

    await this.addMessage(conversation.id, user.id, body);
    return { id: conversation.id };
  }

  async send(user: LocalUser, id: string, body: string) {
    await this.mine(user, id);
    this.checkRate(user.id);
    const message = await this.addMessage(id, user.id, body);
    return this.toMessage(message, user.id);
  }

  // One thread with its messages, oldest first. Opening it marks the other person's messages as read.
  async thread(user: LocalUser, id: string, after?: string) {
    const conversation = await this.mine(user, id);

    let since: Temporal.Instant | null = null;
    if (after) {
      try {
        since = Temporal.Instant.from(after);
      } catch {
        throw new BadRequestException('after must be an ISO date and time');
      }
    }

    // Newest THREAD_LIMIT messages, put back in oldest-first order for display.
    const newest = await db.orm.public.Message.where((m) =>
      since
        ? and(m.conversationId.eq(id), m.createdAt.gt(since))
        : m.conversationId.eq(id),
    )
      .orderBy((m) => m.createdAt.desc())
      .limit(THREAD_LIMIT)
      .all();
    const messages = newest.reverse();

    // The messages the other person wrote are now seen.
    const unseen = messages.filter((m) => m.senderId !== user.id && !m.readAt);
    if (unseen.length > 0) {
      await db.orm.public.Message.where((m) =>
        and(
          m.conversationId.eq(id),
          m.senderId.neq(user.id),
          m.readAt.isNull(),
        ),
      ).updateAll({ readAt: Temporal.Now.instant() });
    }

    const listing = await db.orm.public.Listing.where({
      id: conversation.listingId,
    }).first();

    return {
      id,
      you: conversation.ownerId === user.id ? 'owner' : 'tenant',
      other: await this.other(conversation, user.id),
      listing: listing && {
        id: listing.id,
        title: listing.title,
        area: listing.area,
        propertyType: listing.propertyType,
        rentPrice: listing.rentPrice,
        coverUrl: await this.cover(listing.id),
      },
      messages: messages.map((m) => this.toMessage(m, user.id)),
    };
  }

  // The inbox: every thread this person is in, newest activity first, with the last message and
  // how many messages are waiting to be read.
  async inbox(user: LocalUser) {
    const conversations = await db.orm.public.Conversation.where((c) =>
      or(c.tenantId.eq(user.id), c.ownerId.eq(user.id)),
    )
      .orderBy((c) => c.lastMessageAt.desc())
      .limit(INBOX_LIMIT)
      .all();

    return Promise.all(
      conversations.map(async (c) => {
        const [listing, last, unread, other] = await Promise.all([
          db.orm.public.Listing.where({ id: c.listingId }).first(),
          db.orm.public.Message.where({ conversationId: c.id })
            .orderBy((m) => m.createdAt.desc())
            .first(),
          db.orm.public.Message.where((m) =>
            and(
              m.conversationId.eq(c.id),
              m.senderId.neq(user.id),
              m.readAt.isNull(),
            ),
          ).aggregate((a) => ({ n: a.count() })),
          this.other(c, user.id),
        ]);
        return {
          id: c.id,
          you: c.ownerId === user.id ? 'owner' : 'tenant',
          other,
          listing: listing && {
            id: listing.id,
            title: listing.title,
            area: listing.area,
            propertyType: listing.propertyType,
          },
          lastMessage: last && {
            body: last.body,
            fromYou: last.senderId === user.id,
            createdAt: String(last.createdAt),
          },
          lastMessageAt: String(c.lastMessageAt),
          unread: unread.n,
        };
      }),
    );
  }

  // The number on the bell in the header: messages waiting for this person in any thread.
  async unreadCount(user: LocalUser) {
    const mineThreads = await db.orm.public.Conversation.where((c) =>
      or(c.tenantId.eq(user.id), c.ownerId.eq(user.id)),
    ).all();
    let unread = 0;
    for (const c of mineThreads) {
      const { n } = await db.orm.public.Message.where((m) =>
        and(
          m.conversationId.eq(c.id),
          m.senderId.neq(user.id),
          m.readAt.isNull(),
        ),
      ).aggregate((a) => ({ n: a.count() }));
      unread += n;
    }
    return { unread };
  }

  private toMessage(
    m: {
      id: string;
      senderId: string;
      body: string;
      createdAt: unknown;
      readAt: unknown;
    },
    viewerId: string,
  ) {
    return {
      id: m.id,
      fromYou: m.senderId === viewerId,
      body: m.body,
      createdAt: String(m.createdAt),
      read: m.readAt !== null,
    };
  }
}
