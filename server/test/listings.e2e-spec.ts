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
import { RoutingService } from '../src/routing/routing.service.js';
import { db } from '../src/prisma/db.js';
import { ProfileService } from '../src/profiles/profile.service.js';
import { UsersService } from '../src/users/users.service.js';

// These tests ERASE every table. Never point them at your real development database.
if (!/_test\b/.test(env.databaseUrl)) {
  throw new Error(
    'Refusing to run: DATABASE_URL must point at a database whose name ends in "_test".',
  );
}

// Stands in for ClerkAuthGuard. A test says who it is with the "x-test-clerk-id" header,
// and the guard loads (or creates) that user, exactly like the real guard does after Clerk.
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
let facilityIds: { wifi: string; water: string };

// A listing that passes validation. Tests override the fields they care about.
function payload(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Sunny room near Banepa bus park',
    description:
      'A clean, sunny room with a shared kitchen and a good water supply.',
    propertyType: 'room',
    bedrooms: 1,
    rentPrice: 8000,
    city: 'Banepa',
    area: 'Banepa Bazaar',
    latitude: 27.6298,
    longitude: 85.5218,
    availableFrom: '2026-12-01',
    // A listing needs at least three photos.
    media: [
      { url: 'https://example.com/default-1.jpg', mediaType: 'image' },
      { url: 'https://example.com/default-2.jpg', mediaType: 'image' },
      { url: 'https://example.com/default-3.jpg', mediaType: 'image' },
    ],
    ...overrides,
  };
}

// Makes sure a user exists. verified = has a verified phone number.
async function makeUser(clerkId: string, verified: boolean) {
  const user = await users.findOrCreateByClerkId(clerkId);
  if (verified) {
    await db.orm.public.User.where({ id: user.id }).update({
      phoneVerified: true,
    });
  }
  return user;
}

// Sort helper so sorted lists compare the same way every time.
const byText = (a: string, b: string) => a.localeCompare(b);

const as = (clerkId: string) => ({ 'x-test-clerk-id': clerkId });

// A listing made straight in the database, with the status the test needs.
async function createDirect(
  ownerId: string,
  status: 'active' | 'pending_payment' | 'expired' | 'hidden',
  overrides: Record<string, unknown> = {},
) {
  return db.orm.public.Listing.create({
    ownerId,
    title: 'Listing made for a test',
    description: 'A listing created directly in the database for a test.',
    propertyType: 'room',
    bedrooms: 1,
    rentPrice: 8000,
    city: 'Banepa',
    area: 'Banepa Bazaar',
    latitude: 27.6298,
    longitude: 85.5218,
    availableFrom: Temporal.PlainDate.from('2026-12-01'),
    status,
    ...overrides,
  });
}

// Empties the tables (children first because of the foreign keys).
async function wipe() {
  await db.orm.public.Payment.where((p) => p.id.isNotNull()).deleteAll();
  await db.orm.public.ListingMedia.where((m) => m.id.isNotNull()).deleteAll();
  await db.orm.public.ListingFacility.where((f) =>
    f.listingId.isNotNull(),
  ).deleteAll();
  await db.orm.public.Listing.where((l) => l.id.isNotNull()).deleteAll();
  await db.orm.public.Facility.where((f) => f.id.isNotNull()).deleteAll();
  await db.orm.public.User.where((u) => u.id.isNotNull()).deleteAll();
}

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideGuard(ClerkAuthGuard)
    .useClass(FakeAuthGuard)
    // No call to Clerk in tests.
    .overrideProvider(ProfileService)
    .useValue({
      get: async () => ({
        name: 'Test Owner',
        imageUrl: null,
        memberSince: '2026-11-01T00:00:00Z',
      }),
    })
    .compile();

  app = moduleRef.createNestApplication();
  await app.init();
  users = moduleRef.get(UsersService);

  await wipe();
  const wifi = await db.orm.public.Facility.create({ name: 'WiFi' });
  const water = await db.orm.public.Facility.create({ name: '24h water' });
  facilityIds = { wifi: wifi.id, water: water.id };
});

afterAll(async () => {
  await app.close();
});

const http = () => request(app.getHttpServer());

describe('creating a listing', () => {
  it('rejects a visitor who is not logged in', async () => {
    await http().post('/listings').send(payload()).expect(401);
  });

  it('rejects bad data with a list of what is wrong', async () => {
    await makeUser('creator-validation', true);
    const res = await http()
      .post('/listings')
      .set(as('creator-validation'))
      .send(
        payload({
          rentPrice: 10,
          city: 'Pokhara',
          latitude: 5,
          status: 'active',
        }),
      )
      .expect(400);

    // Nest answers { message: [ "rentPrice must not be less than 500", ... ] }.
    const messages: string[] = res.body.message;
    expect(messages.some((m) => m.startsWith('rentPrice'))).toBe(true); // too cheap
    expect(messages.some((m) => m.startsWith('city'))).toBe(true); // not a supported city
    expect(messages.some((m) => m.startsWith('latitude'))).toBe(true); // not in Nepal
    expect(messages).toContain('property status should not exist'); // owner may not set status
  });

  describe('photo and video rules', () => {
    const photo = (n: number) => ({
      url: `https://example.com/p${n}.jpg`,
      mediaType: 'image',
    });
    const video = { url: 'https://example.com/v.mp4', mediaType: 'video' };
    const create = (media: unknown) =>
      http()
        .post('/listings')
        .set(as('creator-media'))
        .send(payload({ media }));

    it('needs at least three photos', async () => {
      await makeUser('creator-media', true);
      const none = await create([]).expect(400);
      expect(JSON.stringify(none.body)).toContain('at least 3 photos');
      await create([photo(1), photo(2)]).expect(400);
    });

    it('does not count videos as photos', async () => {
      await makeUser('creator-media', true);
      await create([photo(1), photo(2), video, video]).expect(400);
    });

    it('does not accept a video as the cover', async () => {
      await makeUser('creator-media', true);
      const res = await create([video, photo(1), photo(2), photo(3)]).expect(
        400,
      );
      expect(JSON.stringify(res.body)).toContain('cover');
    });

    it('accepts three photos with no video, and with a video', async () => {
      await makeUser('creator-media', true);
      await create([photo(1), photo(2), photo(3)]).expect(201);
      await create([photo(1), photo(2), photo(3), video]).expect(201);
    });
  });

  it('puts a new listing live at once, for 30 days', async () => {
    const user = await makeUser('creator-live', true);
    const res = await http()
      .post('/listings')
      .set(as('creator-live'))
      .send(
        payload({
          facilityIds: [facilityIds.wifi, facilityIds.water],
          media: [
            { url: 'https://example.com/a.jpg', mediaType: 'image' },
            { url: 'https://example.com/b.jpg', mediaType: 'image' },
            { url: 'https://example.com/c.jpg', mediaType: 'image' },
          ],
        }),
      )
      .expect(201);

    expect(res.body.status).toBe('active');
    expect(res.body.ownerId).toBe(user.id);
    expect(res.body.availableFrom).toBe('2026-12-01');
    expect(
      res.body.facilities.map((f: { name: string }) => f.name).sort(byText),
    ).toEqual(['24h water', 'WiFi']);
    expect(res.body.media.map((m: { url: string }) => m.url)).toEqual([
      'https://example.com/a.jpg',
      'https://example.com/b.jpg',
      'https://example.com/c.jpg',
    ]);

    // About 30 days from now.
    const days = (Date.parse(res.body.expiresAt) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThan(30.1);
  });

  it('puts every post live, not only the first, and needs no verified phone', async () => {
    await makeUser('creator-many', false);
    for (const title of ['First property', 'Second property']) {
      const res = await http()
        .post('/listings')
        .set(as('creator-many'))
        .send(payload({ title }))
        .expect(201);
      expect(res.body.status).toBe('active');
      expect(res.body.expiresAt).not.toBeNull();
    }
  });

  it('rejects a facility id that does not exist', async () => {
    await makeUser('creator-bad-facility', true);
    await http()
      .post('/listings')
      .set(as('creator-bad-facility'))
      .send(payload({ facilityIds: ['0b6f1f4e-8f58-4e2f-9d6e-5a2c2d1b7c11'] }))
      .expect(400);
  });
});

describe('location privacy', () => {
  const REAL = { latitude: 27.6298, longitude: 85.5218 };

  // Straight-line distance in metres between two points that are close together.
  function metersBetween(
    a: { latitude: number; longitude: number },
    b: { latitude: number; longitude: number },
  ) {
    const north = (a.latitude - b.latitude) * 111_320;
    const east =
      (a.longitude - b.longitude) *
      111_320 *
      Math.cos((b.latitude * Math.PI) / 180);
    return Math.hypot(north, east);
  }

  it('shows a circle, not the real spot, unless the owner chose exact', async () => {
    await makeUser('loc-hidden', true);
    const created = await http()
      .post('/listings')
      .set(as('loc-hidden'))
      .send(payload()) // showExactLocation not sent: the default is hidden
      .expect(201);

    // The owner always sees the real coordinates and the setting.
    expect(created.body).toMatchObject({ ...REAL, showExactLocation: false });
    const mine = await http()
      .get('/listings/mine')
      .set(as('loc-hidden'))
      .expect(200);
    expect(mine.body[0]).toMatchObject({ ...REAL, showExactLocation: false });

    // The public gets a moved point and a radius.
    const id = created.body.id as string;
    const detail = await http().get(`/listings/${id}`).expect(200);
    expect(detail.body.locationPrecision).toBe('area');
    expect(detail.body.locationRadiusMeters).toBe(400);
    expect(detail.body).not.toHaveProperty('showExactLocation');
    expect(detail.body.latitude).not.toBe(REAL.latitude);
    // Moved 80 to 280 metres, so the real spot is inside the 400 m circle but not at its centre.
    const moved = metersBetween(detail.body, REAL);
    expect(moved).toBeGreaterThan(70);
    expect(moved).toBeLessThan(290);

    // The same answer every time, and the same on the search page.
    const again = await http().get(`/listings/${id}`).expect(200);
    expect(again.body.latitude).toBe(detail.body.latitude);
    expect(again.body.longitude).toBe(detail.body.longitude);
    const search = await http().get('/listings').expect(200);
    const card = search.body.items.find((i: { id: string }) => i.id === id);
    expect(card.latitude).toBe(detail.body.latitude);
    expect(card.locationPrecision).toBe('area');
  });

  it('shows the real spot when the owner chose exact', async () => {
    await makeUser('loc-exact', true);
    const created = await http()
      .post('/listings')
      .set(as('loc-exact'))
      .send(payload({ showExactLocation: true }))
      .expect(201);

    const detail = await http().get(`/listings/${created.body.id}`).expect(200);
    expect(detail.body).toMatchObject({
      ...REAL,
      locationPrecision: 'exact',
      locationRadiusMeters: null,
    });
  });

  it('lets the owner switch it later, and nobody else', async () => {
    await makeUser('loc-switch', true);
    const created = await http()
      .post('/listings')
      .set(as('loc-switch'))
      .send(payload())
      .expect(201);

    await http()
      .patch(`/listings/${created.body.id}`)
      .set(as('loc-exact'))
      .send({ showExactLocation: true })
      .expect(403);
    await http()
      .patch(`/listings/${created.body.id}`)
      .set(as('loc-switch'))
      .send({ showExactLocation: true })
      .expect(200);

    const detail = await http().get(`/listings/${created.body.id}`).expect(200);
    expect(detail.body.locationPrecision).toBe('exact');
  });
});

describe('upload signature', () => {
  it('needs a login, and rejects an unknown file type', async () => {
    await makeUser('uploader', false);
    await http()
      .post('/media/signature')
      .send({ mediaType: 'image' })
      .expect(401);
    await http()
      .post('/media/signature')
      .set(as('uploader'))
      .send({ mediaType: 'audio' })
      .expect(400);
  });

  it('gives a logged-in user a signature, without the secret', async () => {
    const res = await http()
      .post('/media/signature')
      .set(as('uploader'))
      .send({ mediaType: 'video' })
      .expect(200);
    expect(res.body.uploadUrl).toMatch(/\/video\/upload$/);
    expect(res.body.signature).toMatch(/^[0-9a-f]{40}$/);
    expect(res.body).not.toHaveProperty('apiSecret');
  });
});

describe('searching and viewing', () => {
  // A small known set of listings, each by its own verified owner so each one is active.
  const seed = [
    {
      who: 'seed-1',
      title: 'Cheap Banepa room one',
      city: 'Banepa',
      area: 'Banepa Bazaar',
      rentPrice: 5000,
      propertyType: 'room',
      bedrooms: 1,
    },
    {
      who: 'seed-2',
      title: 'Mid Banepa flat two',
      city: 'Banepa',
      area: 'Dhulikhel Road',
      rentPrice: 12000,
      propertyType: 'flat',
      bedrooms: 2,
      petsAllowed: true,
    },
    {
      who: 'seed-3',
      title: 'Pricey Kathmandu house',
      city: 'Kathmandu',
      area: 'Baneshwor 100%',
      rentPrice: 40000,
      propertyType: 'house',
      bedrooms: 4,
      furnishing: 'full',
    },
    {
      who: 'seed-4',
      title: 'Bhaktapur flat four',
      city: 'Bhaktapur',
      area: 'Suryabinayak',
      rentPrice: 15000,
      propertyType: 'flat',
      bedrooms: 3,
    },
  ];
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    await wipe();
    // wipe() removed the facilities, so create them again and remember the new ids.
    const wifi = await db.orm.public.Facility.create({ name: 'WiFi' });
    const water = await db.orm.public.Facility.create({ name: '24h water' });
    facilityIds = { wifi: wifi.id, water: water.id };
    for (const item of seed) {
      const { who, ...rest } = item;
      await makeUser(who, true);
      const res = await http()
        .post('/listings')
        .set(as(who))
        .send(payload(rest))
        .expect(201);
      ids[who] = res.body.id;
      expect(res.body.status).toBe('active');
    }
    // One listing that is not live: it must never show up in public results.
    // It is an older listing from when posting still needed payment, made straight in the database.
    const old = await makeUser('seed-pending', false);
    await createDirect(old.id, 'pending_payment', {
      title: 'Waiting for payment',
    });
  });

  const titles = (res: request.Response) =>
    res.body.items.map((i: { title: string }) => i.title);

  it('lists only live listings, newest first, with page info', async () => {
    const res = await http().get('/listings').expect(200);
    expect(res.body.total).toBe(4);
    expect(res.body.page).toBe(1);
    expect(res.body.pageSize).toBe(12);
    expect(res.body.totalPages).toBe(1);
    expect(titles(res)).toEqual([
      'Bhaktapur flat four',
      'Pricey Kathmandu house',
      'Mid Banepa flat two',
      'Cheap Banepa room one',
    ]);
  });

  it('filters by city', async () => {
    const res = await http().get('/listings?city=Banepa').expect(200);
    expect(res.body.total).toBe(2);
  });

  it('filters by price range and sorts by price', async () => {
    const res = await http()
      .get('/listings?minPrice=10000&maxPrice=20000&sort=price_desc')
      .expect(200);
    expect(titles(res)).toEqual(['Bhaktapur flat four', 'Mid Banepa flat two']);
  });

  it('filters by property type and bedrooms', async () => {
    const flats = await http().get('/listings?propertyType=flat').expect(200);
    expect(flats.body.total).toBe(2);
    const big = await http().get('/listings?bedrooms=3').expect(200);
    expect(titles(big).sort(byText)).toEqual([
      'Bhaktapur flat four',
      'Pricey Kathmandu house',
    ]);
  });

  it('filters by rules and furnishing', async () => {
    const pets = await http().get('/listings?petsAllowed=true').expect(200);
    expect(titles(pets)).toEqual(['Mid Banepa flat two']);
    const furnished = await http().get('/listings?furnishing=full').expect(200);
    expect(titles(furnished)).toEqual(['Pricey Kathmandu house']);
  });

  it('searches part of an area name, ignoring case', async () => {
    const res = await http().get('/listings?area=bazaar').expect(200);
    expect(titles(res)).toEqual(['Cheap Banepa room one']);
  });

  it('treats % in an area search as a normal character', async () => {
    const hit = await http()
      .get('/listings')
      .query({ area: '100%' })
      .expect(200);
    expect(titles(hit)).toEqual(['Pricey Kathmandu house']);
    const wildcard = await http()
      .get('/listings')
      .query({ area: '%' })
      .expect(200);
    expect(wildcard.body.total).toBe(1); // only the area that really contains a "%"
  });

  it('pages through results without repeats', async () => {
    const one = await http()
      .get('/listings?pageSize=3&page=1&sort=price_asc')
      .expect(200);
    const two = await http()
      .get('/listings?pageSize=3&page=2&sort=price_asc')
      .expect(200);
    expect(one.body.totalPages).toBe(2);
    expect(titles(one)).toEqual([
      'Cheap Banepa room one',
      'Mid Banepa flat two',
      'Bhaktapur flat four',
    ]);
    expect(titles(two)).toEqual(['Pricey Kathmandu house']);
  });

  it('rejects bad search parameters', async () => {
    await http().get('/listings?minPrice=9000&maxPrice=100').expect(400);
    await http().get('/listings?pageSize=500').expect(400);
    await http().get('/listings?city=Mars').expect(400);
    await http().get('/listings?page=999999999').expect(400);
  });

  it('lists the facilities for the listing form, A to Z', async () => {
    const res = await http().get('/facilities').expect(200);
    const names = res.body.map((f: { name: string }) => f.name);
    expect(names.length).toBeGreaterThan(0);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });

  it('never shows internal fields to the public', async () => {
    const internal = [
      'ownerId',
      'status',
      'expiresAt',
      'updatedAt',
      'nearestNodeId',
      'fairPriceUpdatedAt',
    ];
    const detail = await http().get(`/listings/${ids['seed-1']}`).expect(200);
    const search = await http().get('/listings').expect(200);
    for (const key of internal) {
      expect(detail.body).not.toHaveProperty(key);
      expect(search.body.items[0]).not.toHaveProperty(key);
    }
    expect(detail.body).toHaveProperty('media');
    expect(detail.body).toHaveProperty('facilities');
  });

  it('shows one live listing to anyone', async () => {
    const res = await http().get(`/listings/${ids['seed-1']}`).expect(200);
    expect(res.body.title).toBe('Cheap Banepa room one');
  });

  it('hides a listing that is not live, and rejects ids that are not uuids', async () => {
    const pending = await db.orm.public.Listing.where({
      status: 'pending_payment',
    }).first();
    await http().get(`/listings/${pending!.id}`).expect(404);
    await http()
      .get('/listings/0b6f1f4e-8f58-4e2f-9d6e-5a2c2d1b7c11')
      .expect(404);
    await http().get('/listings/not-a-uuid').expect(400);
  });

  it('stops showing a listing once it has expired', async () => {
    await db.orm.public.Listing.where({ id: ids['seed-4'] }).update({
      expiresAt: Temporal.Now.instant().subtract({ hours: 1 }),
    });
    const res = await http().get('/listings').expect(200);
    expect(res.body.total).toBe(3);
    await http().get(`/listings/${ids['seed-4']}`).expect(404);
  });

  it('lists my own listings in every status, but not removed ones', async () => {
    await http().get('/listings/mine').expect(401);

    const mine = await http()
      .get('/listings/mine')
      .set(as('seed-pending'))
      .expect(200);
    expect(mine.body).toHaveLength(1);
    expect(mine.body[0].status).toBe('pending_payment');

    const other = await http()
      .get('/listings/mine')
      .set(as('seed-1'))
      .expect(200);
    expect(other.body).toHaveLength(1);
    expect(other.body[0].title).toBe('Cheap Banepa room one');
  });
});

describe('editing and deleting', () => {
  let listingId: string;

  beforeAll(async () => {
    await makeUser('owner', true);
    await makeUser('stranger', true);
    const res = await http()
      .post('/listings')
      .set(as('owner'))
      .send(
        payload({
          title: 'Original title of the listing',
          facilityIds: [facilityIds.wifi],
        }),
      )
      .expect(201);
    listingId = res.body.id;
  });

  it('lets the owner change some fields and leaves the others alone', async () => {
    const before = await http().get(`/listings/${listingId}`).expect(200);
    const beforeUpdatedAt = (await db.orm.public.Listing.where({
      id: listingId,
    }).first())!.updatedAt.toString();

    const res = await http()
      .patch(`/listings/${listingId}`)
      .set(as('owner'))
      .send({
        title: 'A better title for the listing',
        rentPrice: 9500,
        availableFrom: '2027-01-15',
      })
      .expect(200);

    expect(res.body.title).toBe('A better title for the listing');
    expect(res.body.rentPrice).toBe(9500);
    expect(res.body.availableFrom).toBe('2027-01-15');
    // Untouched:
    expect(res.body.description).toBe(before.body.description);
    expect(res.body.city).toBe('Banepa');
    expect(res.body.status).toBe('active');
    expect(res.body.facilities.map((f: { name: string }) => f.name)).toEqual([
      'WiFi',
    ]);
    // The "last changed" time moved forward.
    expect(Date.parse(res.body.updatedAt)).toBeGreaterThan(
      Date.parse(beforeUpdatedAt),
    );
  });

  it('replaces facilities and photos only when they are sent', async () => {
    const res = await http()
      .patch(`/listings/${listingId}`)
      .set(as('owner'))
      .send({
        facilityIds: [facilityIds.water],
        media: [
          { url: 'https://example.com/new-1.jpg', mediaType: 'image' },
          { url: 'https://example.com/new-2.jpg', mediaType: 'image' },
          { url: 'https://example.com/new-3.jpg', mediaType: 'image' },
        ],
      })
      .expect(200);

    expect(res.body.facilities.map((f: { name: string }) => f.name)).toEqual([
      '24h water',
    ]);
    expect(res.body.media.map((m: { url: string }) => m.url)).toEqual([
      'https://example.com/new-1.jpg',
      'https://example.com/new-2.jpg',
      'https://example.com/new-3.jpg',
    ]);

    const again = await http()
      .patch(`/listings/${listingId}`)
      .set(as('owner'))
      .send({ bedrooms: 2 })
      .expect(200);
    expect(again.body.facilities).toHaveLength(1); // not wiped by an unrelated edit
    expect(again.body.media).toHaveLength(3);
  });

  it('refuses a photo list that breaks the rules and keeps the old one', async () => {
    const before = await http().get(`/listings/${listingId}`).expect(200);
    const patch = (media: unknown) =>
      http().patch(`/listings/${listingId}`).set(as('owner')).send({ media });

    await patch([
      { url: 'https://example.com/one.jpg', mediaType: 'image' },
    ]).expect(400);
    await patch([
      { url: 'https://example.com/v.mp4', mediaType: 'video' },
      { url: 'https://example.com/1.jpg', mediaType: 'image' },
      { url: 'https://example.com/2.jpg', mediaType: 'image' },
      { url: 'https://example.com/3.jpg', mediaType: 'image' },
    ]).expect(400);

    const after = await http().get(`/listings/${listingId}`).expect(200);
    expect(after.body.media).toEqual(before.body.media);
  });

  it('does not let the owner set status, owner or fair price', async () => {
    await http()
      .patch(`/listings/${listingId}`)
      .set(as('owner'))
      .send({ status: 'active' })
      .expect(400);
    await http()
      .patch(`/listings/${listingId}`)
      .set(as('owner'))
      .send({ ownerId: '0b6f1f4e-8f58-4e2f-9d6e-5a2c2d1b7c11' })
      .expect(400);
    await http()
      .patch(`/listings/${listingId}`)
      .set(as('owner'))
      .send({ fairPriceLabel: 'below' })
      .expect(400);
  });

  it('answers 400, not 500, when a required field is sent as null', async () => {
    await http()
      .patch(`/listings/${listingId}`)
      .set(as('owner'))
      .send({ availableFrom: null })
      .expect(400);
    await http()
      .patch(`/listings/${listingId}`)
      .set(as('owner'))
      .send({ title: null })
      .expect(400);
    // sizeSqft is optional, so the owner may clear it.
    await http()
      .patch(`/listings/${listingId}`)
      .set(as('owner'))
      .send({ sizeSqft: null })
      .expect(200);
  });

  it('keeps strangers out', async () => {
    await http()
      .patch(`/listings/${listingId}`)
      .set(as('stranger'))
      .send({ rentPrice: 1000 })
      .expect(403);
    await http()
      .delete(`/listings/${listingId}`)
      .set(as('stranger'))
      .expect(403);
    await http()
      .patch(`/listings/${listingId}`)
      .send({ rentPrice: 1000 })
      .expect(401);

    const unchanged = await http().get(`/listings/${listingId}`).expect(200);
    expect(unchanged.body.rentPrice).toBe(9500);
  });

  it('answers 404 for a listing that does not exist', async () => {
    await http()
      .patch('/listings/0b6f1f4e-8f58-4e2f-9d6e-5a2c2d1b7c11')
      .set(as('owner'))
      .send({ rentPrice: 1000 })
      .expect(404);
  });

  it('removes a listing for the owner, and it vanishes everywhere', async () => {
    await http().delete(`/listings/${listingId}`).set(as('owner')).expect(204);

    await http().get(`/listings/${listingId}`).expect(404);
    const mine = await http()
      .get('/listings/mine')
      .set(as('owner'))
      .expect(200);
    expect(mine.body.map((l: { id: string }) => l.id)).not.toContain(listingId);
    await http().delete(`/listings/${listingId}`).set(as('owner')).expect(404); // already gone

    // The row is kept (marked removed), so payments and reports can still point at it.
    const row = await db.orm.public.Listing.where({ id: listingId }).first();
    expect(row?.status).toBe('removed');
  });
});

describe('renewing a listing', () => {
  beforeAll(async () => {
    await wipe();
  });

  const renew = (clerkId: string, id: string) =>
    http().post(`/listings/${id}/renew`).set(as(clerkId));

  const daysLeft = (iso: string) => (Date.parse(iso) - Date.now()) / 86_400_000;

  it('needs a login', async () => {
    await http()
      .post('/listings/0b6f1f4e-8f58-4e2f-9d6e-5a2c2d1b7c11/renew')
      .expect(401);
  });

  it('puts an expired listing back online for 30 days', async () => {
    const owner = await makeUser('renew-owner', false);
    const listing = await createDirect(owner.id, 'expired', {
      expiresAt: Temporal.Now.instant().subtract({ hours: 48 }),
    });

    const res = await renew('renew-owner', listing.id).expect(200);
    expect(res.body.status).toBe('active');
    expect(daysLeft(res.body.expiresAt)).toBeGreaterThan(29.9);
    // It is public again.
    await http().get(`/listings/${listing.id}`).expect(200);
  });

  it('renews a listing that is still marked live but is past its end date', async () => {
    const owner = await makeUser('renew-owner', false);
    const listing = await createDirect(owner.id, 'active', {
      expiresAt: Temporal.Now.instant().subtract({ hours: 1 }),
    });
    await http().get(`/listings/${listing.id}`).expect(404);

    // The owner is told the truth: it has ended, so it shows as expired.
    const mine = await http()
      .get('/listings/mine')
      .set(as('renew-owner'))
      .expect(200);
    const row = mine.body.find((l: { id: string }) => l.id === listing.id);
    expect(row.status).toBe('expired');

    const res = await renew('renew-owner', listing.id).expect(200);
    expect(daysLeft(res.body.expiresAt)).toBeGreaterThan(29.9);
    await http().get(`/listings/${listing.id}`).expect(200);
  });

  it('publishes an older listing that was waiting for payment', async () => {
    const owner = await makeUser('renew-owner', false);
    const listing = await createDirect(owner.id, 'pending_payment');

    const res = await renew('renew-owner', listing.id).expect(200);
    expect(res.body.status).toBe('active');
    expect(res.body.expiresAt).not.toBeNull();
  });

  it('refuses a listing that is still live, so the 30 days cannot be stacked', async () => {
    const owner = await makeUser('renew-owner', false);
    const listing = await createDirect(owner.id, 'active', {
      expiresAt: Temporal.Now.instant().add({ hours: 24 * 10 }),
    });
    const before = (await db.orm.public.Listing.where({
      id: listing.id,
    }).first())!;

    await renew('renew-owner', listing.id).expect(400);
    const after = (await db.orm.public.Listing.where({
      id: listing.id,
    }).first())!;
    expect(after.expiresAt?.toString()).toBe(before.expiresAt?.toString());
  });

  it('does not bring back a listing a moderator hid', async () => {
    const owner = await makeUser('renew-owner', false);
    const listing = await createDirect(owner.id, 'hidden');
    await renew('renew-owner', listing.id).expect(400);
    const after = await db.orm.public.Listing.where({ id: listing.id }).first();
    expect(after?.status).toBe('hidden');
  });

  it("refuses someone else's listing", async () => {
    const owner = await makeUser('renew-owner', false);
    await makeUser('renew-stranger', false);
    const listing = await createDirect(owner.id, 'expired');
    await renew('renew-stranger', listing.id).expect(403);
  });

  it('returns 404 for a listing that does not exist, 400 for a bad id', async () => {
    await makeUser('renew-owner', false);
    await renew('renew-owner', '0b6f1f4e-8f58-4e2f-9d6e-5a2c2d1b7c11').expect(
      404,
    );
    await renew('renew-owner', 'not-a-uuid').expect(400);
  });
});

describe('searching by travel time', () => {
  // A made-up straight road with four junctions about 220 m apart, two-way, 2 minutes per piece:
  // J0 -- J1 -- J2 -- J3. Rooms stand on the junctions; the destination is J0.
  const LAT = 27.7;
  const lons = [85.3, 85.302, 85.304, 85.306];
  const graph = {
    osmIds: [1, 2, 3, 4],
    lat: lons.map(() => LAT),
    lon: lons,
    edgeFrom: [0, 1, 1, 2, 2, 3],
    edgeTo: [1, 0, 2, 1, 3, 2],
    edgeMinutes: [2, 2, 2, 2, 2, 2],
  };

  async function room(title: string, lon: number, lat = LAT) {
    const owner = await makeUser(`travel-${title}`, false);
    return createDirect(owner.id, 'active', {
      title,
      longitude: lon,
      latitude: lat,
      // search only shows listings that have not expired
      expiresAt: Temporal.Now.instant().add({ hours: 24 * 30 }),
    });
  }

  beforeAll(() => {
    app.get(RoutingService).useGraph(graph);
  });

  it('lists the rooms nearest to the destination first, with their minutes', async () => {
    await wipe();
    await room('far', lons[3]!);
    await room('near', lons[1]!);
    await room('mid', lons[2]!);

    const res = await http()
      .get('/listings')
      .query({ destLat: LAT, destLng: lons[0] })
      .expect(200);
    expect(res.body.items.map((i: { title: string }) => i.title)).toEqual([
      'near',
      'mid',
      'far',
    ]);
    expect(
      res.body.items.map((i: { travelMinutes: number }) => i.travelMinutes),
    ).toEqual([2, 4, 6]);
    expect(res.body.total).toBe(3);
  });

  it('keeps only the rooms within maxTravelMinutes, and counts only those', async () => {
    await wipe();
    await room('far', lons[3]!); // 6 minutes
    await room('near', lons[1]!); // 2 minutes
    await room('mid', lons[2]!); // 4 minutes
    await room('lost', 86.5, 28.5); // no travel time, so never "within" a limit

    const res = await http()
      .get('/listings')
      .query({ destLat: LAT, destLng: lons[0], maxTravelMinutes: 4 })
      .expect(200);
    expect(res.body.items.map((i: { title: string }) => i.title)).toEqual([
      'near',
      'mid',
    ]);
    expect(res.body.total).toBe(2);
    expect(res.body.totalPages).toBe(1);
  });

  it('refuses maxTravelMinutes without a destination', async () => {
    await http().get('/listings').query({ maxTravelMinutes: 10 }).expect(400);
  });

  it('still shows a room with no road nearby, after the others, with null minutes', async () => {
    await wipe();
    await room('near', lons[1]!);
    await room('lost', 86.5, 28.5); // nowhere near our roads

    const res = await http()
      .get('/listings')
      .query({ destLat: LAT, destLng: lons[0] })
      .expect(200);
    expect(res.body.items.map((i: { title: string }) => i.title)).toEqual([
      'near',
      'lost',
    ]);
    expect(res.body.items[1].travelMinutes).toBeNull();
  });

  it('works with the other filters and with pages', async () => {
    await wipe();
    await room('a', lons[1]!);
    await room('b', lons[2]!);
    await room('c', lons[3]!);

    const page2 = await http()
      .get('/listings')
      .query({ destLat: LAT, destLng: lons[0], pageSize: 2, page: 2 })
      .expect(200);
    expect(page2.body.items.map((i: { title: string }) => i.title)).toEqual([
      'c',
    ]);
    expect(page2.body.totalPages).toBe(2);

    const none = await http()
      .get('/listings')
      .query({ destLat: LAT, destLng: lons[0], city: 'Kathmandu' })
      .expect(200);
    expect(none.body.items).toEqual([]);
  });

  it('does not add travelMinutes to a normal search', async () => {
    await wipe();
    await room('plain', lons[1]!);
    const res = await http().get('/listings').expect(200);
    expect(res.body.items[0]).not.toHaveProperty('travelMinutes');
  });

  it('refuses a destination outside the area we cover', async () => {
    await http()
      .get('/listings')
      .query({ destLat: 28.2096, destLng: 83.9856 })
      .expect(400);
  });

  it('refuses half a destination and conflicting sorts', async () => {
    await http().get('/listings').query({ destLat: LAT }).expect(400);
    await http()
      .get('/listings')
      .query({ destLat: LAT, destLng: lons[0], sort: 'price_asc' })
      .expect(400);
    await http().get('/listings').query({ sort: 'travel_time' }).expect(400);
    await http()
      .get('/listings')
      .query({ destLat: 123, destLng: lons[0] })
      .expect(400);
  });
});

describe('fair price', () => {
  // A corner of the valley no other test uses, so only these listings are neighbours.
  const spot = { latitude: 27.62, longitude: 85.22, city: 'Kathmandu' };
  const house = (rentPrice: number) =>
    payload({ ...spot, propertyType: 'house', bedrooms: 3, rentPrice });
  const created: Record<string, string> = {};

  async function post(owner: string, rentPrice: number) {
    const res = await http()
      .post('/listings')
      .set(as(owner))
      .send(house(rentPrice))
      .expect(201);
    return res.body.id as string;
  }

  beforeAll(async () => {
    await makeUser('fair-owner', true);
  });

  it('says "not enough data" while there are fewer than 3 neighbours', async () => {
    created['a'] = await post('fair-owner', 30000);
    created['b'] = await post('fair-owner', 31000);
    const res = await http().get(`/listings/${created['a']}`).expect(200);
    expect(res.body.fairPriceLabel).toBe('not_enough_data');
    expect(res.body.benchmarkPrice).toBeNull();
  });

  it('labels a new listing against the median of its neighbours', async () => {
    created['c'] = await post('fair-owner', 32000);
    created['d'] = await post('fair-owner', 33000);
    // neighbours of a cheap new listing: 30000, 31000, 32000, 33000 -> median 31500
    created['cheap'] = await post('fair-owner', 20000);
    const cheap = await http().get(`/listings/${created['cheap']}`).expect(200);
    expect(cheap.body).toMatchObject({
      fairPriceLabel: 'below',
      benchmarkPrice: 31500,
      comparableCount: 4,
    });

    created['dear'] = await post('fair-owner', 60000);
    const dear = await http().get(`/listings/${created['dear']}`).expect(200);
    expect(dear.body.fairPriceLabel).toBe('above');
  });

  it('shows the label on search cards and recalculates when the rent is edited', async () => {
    const id = created['cheap']!;
    const card = (
      await http()
        .get('/listings?propertyType=house&city=Kathmandu')
        .expect(200)
    ).body.items.find((i: { id: string }) => i.id === id);
    expect(card.fairPriceLabel).toBe('below');

    const edited = await http()
      .patch(`/listings/${id}`)
      .set(as('fair-owner'))
      .send({ rentPrice: 32000 })
      .expect(200);
    expect(edited.body.fairPriceLabel).toBe('fair');
  });

  it('shows who listed the place, and only the name, picture and join date', async () => {
    const id = await post('fair-owner', 32000);
    const res = await http().get(`/listings/${id}`).expect(200);
    expect(res.body.owner).toEqual({
      name: 'Test Owner',
      imageUrl: null,
      memberSince: '2026-11-01T00:00:00Z',
    });
    expect(res.body).not.toHaveProperty('ownerId');
  });
});
