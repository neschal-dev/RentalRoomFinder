import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { ClerkAuthGuard } from '../src/auth/guard/guard.guard.js';
import { env } from '../src/env.js';
import { db } from '../src/prisma/db.js';
import { ProfileService } from '../src/profiles/profile.service.js';
import { UsersService } from '../src/users/users.service.js';

// These tests ERASE every table. Never point them at your real development database.
if (!/_test\b/.test(env.databaseUrl)) {
  throw new Error(
    'Refusing to run: DATABASE_URL must point at a database whose name ends in "_test".',
  );
}

// Stands in for the Clerk login: the "x-test-clerk-id" header says who is calling.
@Injectable()
class FakeAuthGuard implements CanActivate {
  constructor(@Inject(UsersService) private readonly users: UsersService) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    const clerkId = req.headers['x-test-clerk-id'];
    if (!clerkId) throw new UnauthorizedException('Please sign in');
    req.currentUser = await this.users.findOrCreateByClerkId(String(clerkId));
    return true;
  }
}

let app: INestApplication;
let users: UsersService;
let listingId: string;
let expiredListingId: string;

const http = () => request(app.getHttpServer());
const as = (clerkId: string) => ({ 'x-test-clerk-id': clerkId });

async function wipe() {
  await db.orm.public.Message.where((m) => m.id.isNotNull()).deleteAll();
  await db.orm.public.Conversation.where((c) => c.id.isNotNull()).deleteAll();
  await db.orm.public.ListingMedia.where((m) => m.id.isNotNull()).deleteAll();
  await db.orm.public.ListingFacility.where((f) =>
    f.listingId.isNotNull(),
  ).deleteAll();
  await db.orm.public.Listing.where((l) => l.id.isNotNull()).deleteAll();
  await db.orm.public.User.where((u) => u.id.isNotNull()).deleteAll();
}

function newListing(ownerId: string, over: Record<string, unknown> = {}) {
  return db.orm.public.Listing.create({
    ownerId,
    title: 'Room near the bus park',
    description: 'A clean room with a shared kitchen and water.',
    propertyType: 'room',
    bedrooms: 1,
    rentPrice: 8000,
    city: 'Banepa',
    area: 'Banepa Bazaar',
    latitude: 27.6298,
    longitude: 85.5218,
    availableFrom: Temporal.PlainDate.from('2026-12-01'),
    status: 'active',
    expiresAt: Temporal.Now.instant().add({ hours: 24 * 30 }),
    ...over,
  });
}

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideGuard(ClerkAuthGuard)
    .useClass(FakeAuthGuard)
    // No call to Clerk in tests: every person is "Test Person".
    .overrideProvider(ProfileService)
    .useValue({
      get: async () => ({
        name: 'Test Person',
        imageUrl: 'https://img.test/a.png',
      }),
    })
    .compile();
  app = moduleRef.createNestApplication();
  await app.init();
  users = moduleRef.get(UsersService);

  await wipe();
  const owner = await users.findOrCreateByClerkId('owner');
  listingId = (await newListing(owner.id)).id;
  expiredListingId = (
    await newListing(owner.id, {
      expiresAt: Temporal.Now.instant().subtract({ hours: 24 }),
    })
  ).id;
});

afterAll(async () => {
  await wipe();
  await app.close();
});

describe('starting a conversation', () => {
  it('needs a login', async () => {
    await http()
      .post('/conversations')
      .send({ listingId, body: 'Hi' })
      .expect(401);
    await http().get('/conversations').expect(401);
  });

  it('lets a tenant write to the owner, and reuses the thread the next time', async () => {
    const first = await http()
      .post('/conversations')
      .set(as('tenant-a'))
      .send({ listingId, body: 'Is the room still free?' })
      .expect(201);
    const second = await http()
      .post('/conversations')
      .set(as('tenant-a'))
      .send({ listingId, body: 'Can I visit tomorrow?' })
      .expect(201);
    expect(second.body.id).toBe(first.body.id);

    const thread = await http()
      .get(`/conversations/${first.body.id}`)
      .set(as('tenant-a'))
      .expect(200);
    expect(thread.body.you).toBe('tenant');
    expect(
      thread.body.messages.every((m: { fromYou: boolean }) => m.fromYou),
    ).toBe(true);
    expect(thread.body.messages.map((m: { body: string }) => m.body)).toEqual([
      'Is the room still free?',
      'Can I visit tomorrow?',
    ]);
    expect(thread.body.listing.title).toBe('Room near the bus park');
    expect(thread.body.other).toEqual({
      name: 'Test Person',
      imageUrl: 'https://img.test/a.png',
    });
    expect(thread.body.listing).toHaveProperty('coverUrl');
  });

  it('refuses your own listing, a missing or ended listing, and empty or huge text', async () => {
    await http()
      .post('/conversations')
      .set(as('owner'))
      .send({ listingId, body: 'Hello me' })
      .expect(400);
    await http()
      .post('/conversations')
      .set(as('tenant-b'))
      .send({ listingId: expiredListingId, body: 'Hi' })
      .expect(404);
    await http()
      .post('/conversations')
      .set(as('tenant-b'))
      .send({ listingId, body: '    ' })
      .expect(400);
    await http()
      .post('/conversations')
      .set(as('tenant-b'))
      .send({ listingId, body: 'x'.repeat(1001) })
      .expect(400);
  });
});

describe('reading and replying', () => {
  let id: string;

  beforeAll(async () => {
    const res = await http()
      .post('/conversations')
      .set(as('tenant-c'))
      .send({ listingId, body: 'Hello owner' })
      .expect(201);
    id = res.body.id;
  });

  it('shows the owner an unread count, then clears it when the thread is opened', async () => {
    const before = await http()
      .get('/conversations')
      .set(as('owner'))
      .expect(200);
    const row = before.body.find((c: { id: string }) => c.id === id);
    expect(row.unread).toBe(1);
    expect(row.you).toBe('owner');
    expect(row.lastMessage).toMatchObject({
      body: 'Hello owner',
      fromYou: false,
    });

    const count = await http()
      .get('/conversations/unread-count')
      .set(as('owner'))
      .expect(200);
    expect(count.body.unread).toBeGreaterThanOrEqual(1);

    await http().get(`/conversations/${id}`).set(as('owner')).expect(200);
    const after = await http()
      .get('/conversations')
      .set(as('owner'))
      .expect(200);
    expect(after.body.find((c: { id: string }) => c.id === id).unread).toBe(0);
  });

  it('lets the owner reply and the tenant see it, and "after" returns only newer messages', async () => {
    await http()
      .post(`/conversations/${id}/messages`)
      .set(as('owner'))
      .send({ body: 'Yes, come at 5pm' })
      .expect(201);

    const full = await http()
      .get(`/conversations/${id}`)
      .set(as('tenant-c'))
      .expect(200);
    expect(full.body.messages).toHaveLength(2);
    const firstTime = full.body.messages[0].createdAt;

    const newer = await http()
      .get(`/conversations/${id}?after=${encodeURIComponent(firstTime)}`)
      .set(as('tenant-c'))
      .expect(200);
    expect(newer.body.messages.map((m: { body: string }) => m.body)).toEqual([
      'Yes, come at 5pm',
    ]);
    await http()
      .get(`/conversations/${id}?after=yesterday`)
      .set(as('tenant-c'))
      .expect(400);
  });

  it('hides a thread from everyone who is not in it', async () => {
    await http().get(`/conversations/${id}`).set(as('stranger')).expect(404);
    await http()
      .post(`/conversations/${id}/messages`)
      .set(as('stranger'))
      .send({ body: 'Let me in' })
      .expect(404);
    const inbox = await http()
      .get('/conversations')
      .set(as('stranger'))
      .expect(200);
    expect(inbox.body).toEqual([]);
  });
});

describe('unread messages', () => {
  it('clears ALL unread messages when the thread is opened, not just one', async () => {
    const res = await http()
      .post('/conversations')
      .set(as('tenant-d'))
      .send({ listingId, body: 'One' })
      .expect(201);
    const id = res.body.id;
    for (const body of ['Two', 'Three']) {
      await http()
        .post(`/conversations/${id}/messages`)
        .set(as('tenant-d'))
        .send({ body })
        .expect(201);
    }
    const before = await http()
      .get('/conversations')
      .set(as('owner'))
      .expect(200);
    expect(before.body.find((c: { id: string }) => c.id === id).unread).toBe(3);

    await http().get(`/conversations/${id}`).set(as('owner')).expect(200);
    const after = await http()
      .get('/conversations')
      .set(as('owner'))
      .expect(200);
    expect(after.body.find((c: { id: string }) => c.id === id).unread).toBe(0);
  });
});

describe('spam control', () => {
  it('stops someone who sends more than 20 messages in a minute', async () => {
    const res = await http()
      .post('/conversations')
      .set(as('spammer'))
      .send({ listingId, body: 'one' })
      .expect(201);
    let blockedAt = 0;
    for (let i = 2; i <= 25; i++) {
      const r = await http()
        .post(`/conversations/${res.body.id}/messages`)
        .set(as('spammer'))
        .send({ body: `message ${i}` });
      if (r.status === 429) {
        blockedAt = i;
        break;
      }
    }
    expect(blockedAt).toBe(21);
  });
});
