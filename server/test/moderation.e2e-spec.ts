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
const http = () => request(app.getHttpServer());
const as = (clerkId: string) => ({ 'x-test-clerk-id': clerkId });

async function wipe() {
  await db.orm.public.AdminAction.where((a) => a.id.isNotNull()).deleteAll();
  await db.orm.public.Report.where((r) => r.id.isNotNull()).deleteAll();
  await db.orm.public.Message.where((m) => m.id.isNotNull()).deleteAll();
  await db.orm.public.Conversation.where((c) => c.id.isNotNull()).deleteAll();
  await db.orm.public.ListingMedia.where((m) => m.id.isNotNull()).deleteAll();
  await db.orm.public.ListingFacility.where((f) =>
    f.listingId.isNotNull(),
  ).deleteAll();
  await db.orm.public.Listing.where((l) => l.id.isNotNull()).deleteAll();
  await db.orm.public.User.where((u) => u.id.isNotNull()).deleteAll();
}

function newListing(ownerId: string, title: string) {
  return db.orm.public.Listing.create({
    ownerId,
    title,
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
  });
}

let owner: { id: string };
let listingId: string;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideGuard(ClerkAuthGuard)
    .useClass(FakeAuthGuard)
    .overrideProvider(ProfileService)
    .useValue({
      get: async () => ({
        name: 'Test Person',
        imageUrl: null,
        memberSince: null,
      }),
    })
    .compile();
  app = moduleRef.createNestApplication();
  await app.init();
  users = moduleRef.get(UsersService);

  await wipe();
  owner = await users.findOrCreateByClerkId('owner');
  const admin = await users.findOrCreateByClerkId('admin');
  await db.orm.public.User.where({ id: admin.id }).update({ role: 'admin' });
  listingId = (await newListing(owner.id, 'Room near the bus park')).id;
});

afterAll(async () => {
  await wipe();
  await app.close();
});

describe('reporting a listing', () => {
  it('needs a login, and refuses a bad reason or your own listing', async () => {
    await http()
      .post(`/listings/${listingId}/report`)
      .send({ reason: 'fake' })
      .expect(401);
    await http()
      .post(`/listings/${listingId}/report`)
      .set(as('r1'))
      .send({ reason: 'because' })
      .expect(400);
    await http()
      .post(`/listings/${listingId}/report`)
      .set(as('owner'))
      .send({ reason: 'fake' })
      .expect(400);
  });

  it('counts one report per person, and hides the listing at three', async () => {
    const report = (who: string) =>
      http()
        .post(`/listings/${listingId}/report`)
        .set(as(who))
        .send({ reason: 'scam' });

    await report('r1').expect(201);
    await report('r1').expect(409); // the same person again
    await report('r2').expect(201);
    expect((await http().get(`/listings/${listingId}`)).status).toBe(200); // still live

    await report('r3').expect(201); // the third different person
    await http().get(`/listings/${listingId}`).expect(404); // now hidden from the public

    const mine = await http()
      .get('/listings/mine')
      .set(as('owner'))
      .expect(200);
    const row = mine.body.find((l: { id: string }) => l.id === listingId);
    expect(row.status).toBe('hidden');
    expect(row.hiddenReason).toContain('several reports');
  });
});

describe('the admin area', () => {
  it('is closed to everyone who is not an admin', async () => {
    await http().get('/admin/reports').expect(401);
    await http().get('/admin/reports').set(as('owner')).expect(403);
    await http()
      .post(`/admin/listings/${listingId}/remove`)
      .set(as('owner'))
      .send({ reason: 'x'.repeat(5) })
      .expect(403);
  });

  it('shows the reported listing in the queue with its reasons', async () => {
    const res = await http().get('/admin/reports').set(as('admin')).expect(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({ count: 3, reasons: { scam: 3 } });
    expect(res.body[0].listing.id).toBe(listingId);
    const overview = await http()
      .get('/admin/overview')
      .set(as('admin'))
      .expect(200);
    expect(overview.body.reportedListings).toBe(1);
  });

  it('"keep" ends the reports, puts the listing back, and is logged', async () => {
    await http()
      .post(`/admin/listings/${listingId}/keep`)
      .set(as('admin'))
      .send({})
      .expect(201);
    await http().get(`/listings/${listingId}`).expect(200);
    expect((await http().get('/admin/reports').set(as('admin'))).body).toEqual(
      [],
    );

    // The old reports no longer count, so one new report does not hide it again.
    await http()
      .post(`/listings/${listingId}/report`)
      .set(as('r4'))
      .send({ reason: 'other' })
      .expect(201);
    await http().get(`/listings/${listingId}`).expect(200);

    const log = await http()
      .get('/admin/activity')
      .set(as('admin'))
      .expect(200);
    expect(log.body[0]).toMatchObject({
      action: 'keep_listing',
      targetId: listingId,
    });
  });

  it('hides and removes with a reason the owner can read, and can restore', async () => {
    await http()
      .post(`/admin/listings/${listingId}/hide`)
      .set(as('admin'))
      .send({ reason: 'ok' })
      .expect(400); // reason too short
    await http()
      .post(`/admin/listings/${listingId}/hide`)
      .set(as('admin'))
      .send({ reason: 'Photos are not of this room' })
      .expect(201);
    await http().get(`/listings/${listingId}`).expect(404);
    const mine = await http()
      .get('/listings/mine')
      .set(as('owner'))
      .expect(200);
    expect(
      mine.body.find((l: { id: string }) => l.id === listingId).hiddenReason,
    ).toBe('Photos are not of this room');

    await http()
      .post(`/admin/listings/${listingId}/restore`)
      .set(as('admin'))
      .expect(201);
    await http().get(`/listings/${listingId}`).expect(200);

    await http()
      .post(`/admin/listings/${listingId}/remove`)
      .set(as('admin'))
      .send({ reason: 'Clearly spam' })
      .expect(201);
    await http().get(`/listings/${listingId}`).expect(404);
    await http()
      .post(`/admin/listings/${listingId}/restore`)
      .set(as('admin'))
      .expect(201);
  });
});

describe('banning a user', () => {
  it('stops them using the API and hides their live listings, until unbanned', async () => {
    const mineList = await http()
      .get('/admin/users')
      .set(as('admin'))
      .expect(200);
    const target = mineList.body.items.find(
      (u: { id: string; role: string }) => u.id === owner.id,
    );
    expect(target.banned).toBe(false);

    await http()
      .post(`/admin/users/${owner.id}/ban`)
      .set(as('admin'))
      .send({ reason: 'Posting fake rooms' })
      .expect(201);

    const blocked = await http()
      .get('/conversations')
      .set(as('owner'))
      .expect(403);
    expect(blocked.body.message).toContain('Posting fake rooms');
    await http().get(`/listings/${listingId}`).expect(404);

    const bannedOnly = await http()
      .get('/admin/users?bannedOnly=true')
      .set(as('admin'))
      .expect(200);
    expect(bannedOnly.body.items.map((u: { id: string }) => u.id)).toEqual([
      owner.id,
    ]);

    await http()
      .post(`/admin/users/${owner.id}/unban`)
      .set(as('admin'))
      .expect(201);
    await http().get('/conversations').set(as('owner')).expect(200);
    await http().get(`/listings/${listingId}`).expect(200); // restored: the ban had hidden it
  });

  it('does not let an admin ban an admin or themselves', async () => {
    const admin = await users.findOrCreateByClerkId('admin');
    await http()
      .post(`/admin/users/${admin.id}/ban`)
      .set(as('admin'))
      .send({ reason: 'Testing' })
      .expect(400);
  });

  it('does not bring back a listing that was hidden for another reason', async () => {
    await http()
      .post(`/admin/listings/${listingId}/hide`)
      .set(as('admin'))
      .send({ reason: 'Wrong photos' })
      .expect(201);
    await http()
      .post(`/admin/users/${owner.id}/ban`)
      .set(as('admin'))
      .send({ reason: 'Spam' })
      .expect(201);
    await http()
      .post(`/admin/users/${owner.id}/unban`)
      .set(as('admin'))
      .expect(201);
    await http().get(`/listings/${listingId}`).expect(404); // still hidden by the admin's own decision
  });
});

describe('telling the owner', () => {
  const mine = async () =>
    (await http().get('/listings/mine').set(as('owner')).expect(200)).body as {
      id: string;
      status: string;
      hiddenReason: string | null;
    }[];
  const inbox = async (who: string) =>
    (await http().get('/notifications').set(as(who)).expect(200)).body as {
      title: string;
      body: string | null;
      read: boolean;
    }[];

  it('notifies on removal and keeps the listing in "my listings"', async () => {
    const id = (await newListing(owner.id, 'Room to be removed')).id;
    await http()
      .post(`/admin/listings/${id}/remove`)
      .set(as('admin'))
      .send({ reason: 'Not a real room' })
      .expect(201);

    expect((await inbox('owner'))[0]).toMatchObject({
      title: 'An admin removed your listing "Room to be removed"',
      body: 'Not a real room',
      read: false,
    });
    expect((await mine()).find((l) => l.id === id)).toMatchObject({
      status: 'removed',
      hiddenReason: 'Not a real room',
    });
  });

  it('keeps notifications private, and marks them read', async () => {
    expect(await inbox('r1')).toEqual([]);
    const count = async () =>
      (await http().get('/notifications/unread').set(as('owner'))).body.unread;
    expect(await count()).toBeGreaterThan(0);
    await http().post('/notifications/read').set(as('owner')).expect(201);
    expect(await count()).toBe(0);
    await http().get('/notifications').expect(401);
  });

  it('lets only the owner remove one of their notifications', async () => {
    const [first] = (await http().get('/notifications').set(as('owner'))).body;
    await http().delete(`/notifications/${first.id}`).set(as('r1')).expect(404);
    await http()
      .delete(`/notifications/${first.id}`)
      .set(as('owner'))
      .expect(200);
    const left = (await http().get('/notifications').set(as('owner'))).body;
    expect(left.map((n: { id: string }) => n.id)).not.toContain(first.id);
  });

  it('does not list what the owner deleted themselves', async () => {
    const id = (await newListing(owner.id, 'Room the owner deletes')).id;
    await http()
      .post(`/admin/listings/${id}/hide`)
      .set(as('admin'))
      .send({ reason: 'Blurry photos' })
      .expect(201);
    await http().delete(`/listings/${id}`).set(as('owner')).expect(204);
    expect((await mine()).map((l) => l.id)).not.toContain(id);
  });
});

describe('finding a removed listing again', () => {
  it('shows it under "removed" and can restore it', async () => {
    const id = (await newListing(owner.id, 'Removed then restored')).id;
    await http()
      .post(`/admin/listings/${id}/remove`)
      .set(as('admin'))
      .send({ reason: 'Removed by mistake' })
      .expect(201);
    const removed = await http()
      .get('/admin/listings?page=1&status=removed')
      .set(as('admin'))
      .expect(200);
    expect(removed.body.items.map((l: { id: string }) => l.id)).toContain(id);
    const log = async () =>
      (await http().get('/admin/activity').set(as('admin'))).body.find(
        (a: { targetId: string }) => a.targetId === id,
      );
    expect(await log()).toMatchObject({
      targetName: 'Removed then restored',
      canUndo: true,
    });
    await http()
      .post(`/admin/listings/${id}/restore`)
      .set(as('admin'))
      .send({})
      .expect(201);
    await http().get(`/listings/${id}`).expect(200);
    expect((await log()).canUndo).toBe(false);
  });

  it('leaves what the owner deleted alone', async () => {
    const id = (await newListing(owner.id, 'Deleted by its owner')).id;
    await http().delete(`/listings/${id}`).set(as('owner')).expect(204);
    const removed = await http()
      .get('/admin/listings?status=removed')
      .set(as('admin'));
    expect(removed.body.items.map((l: { id: string }) => l.id)).not.toContain(
      id,
    );
    await http()
      .post(`/admin/listings/${id}/restore`)
      .set(as('admin'))
      .send({})
      .expect(400);
  });
});
