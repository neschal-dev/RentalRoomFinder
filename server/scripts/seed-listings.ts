// Fills the database with about 40 sample rooms in Kathmandu, Bhaktapur and Banepa, so search,
// travel-time ranking and (later) the fair price indicator have something to work on.
//
//   pnpm seed          add the sample rooms
//   pnpm seed:clear    remove ONLY the sample rooms (your real listings are never touched)
//   pnpm seed --yes    skip the question when the database already has listings
//
// Photos come from Pexels, so PEXELS_API_KEY must be in .env (see sample-photos.ts).
//
// Every sample room belongs to one account, "seed_sample_owner". That is how we find them again.
// The data is always the same (a fixed random seed), so two runs give the same rooms.

import { createInterface } from 'node:readline/promises';
import { env } from '../src/env.js';
import { db } from '../src/prisma/db.js';
import { distanceKm } from '../src/routing/geo.js';
import { PricingService } from '../src/pricing/pricing.service.js';
import { loadRoadGraph } from '../src/routing/road-graph.js';
import { loadPools, pickPhotos } from './sample-photos.js';

const SEED_OWNER_CLERK_ID = 'seed_sample_owner';
const ROOM_COUNT = 40;

// Where sample rooms go. rent = typical monthly rent of a single room there, in NPR.
// weight = how many rooms are placed in this area, relative to the others.
const AREAS = [
  {
    city: 'Kathmandu',
    area: 'Thamel',
    lat: 27.7154,
    lon: 85.3123,
    rent: 14000,
    weight: 4,
  },
  {
    city: 'Kathmandu',
    area: 'Baneshwor',
    lat: 27.6915,
    lon: 85.3425,
    rent: 11000,
    weight: 4,
  },
  {
    city: 'Kathmandu',
    area: 'Koteshwor',
    lat: 27.678,
    lon: 85.349,
    rent: 9500,
    weight: 3,
  },
  {
    city: 'Kathmandu',
    area: 'Kalanki',
    lat: 27.6935,
    lon: 85.2814,
    rent: 8500,
    weight: 3,
  },
  {
    city: 'Kathmandu',
    area: 'Jawalakhel',
    lat: 27.6683,
    lon: 85.3139,
    rent: 12500,
    weight: 3,
  },
  {
    city: 'Kathmandu',
    area: 'Balaju',
    lat: 27.7348,
    lon: 85.304,
    rent: 9000,
    weight: 2,
  },
  {
    city: 'Kathmandu',
    area: 'Maharajgunj',
    lat: 27.737,
    lon: 85.33,
    rent: 13000,
    weight: 2,
  },
  {
    city: 'Kathmandu',
    area: 'Chabahil',
    lat: 27.719,
    lon: 85.347,
    rent: 10000,
    weight: 2,
  },
  {
    city: 'Bhaktapur',
    area: 'Suryabinayak',
    lat: 27.66,
    lon: 85.42,
    rent: 7500,
    weight: 3,
  },
  {
    city: 'Bhaktapur',
    area: 'Bhaktapur Durbar Square',
    lat: 27.6722,
    lon: 85.4298,
    rent: 8500,
    weight: 3,
  },
  {
    city: 'Bhaktapur',
    area: 'Thimi',
    lat: 27.679,
    lon: 85.387,
    rent: 7500,
    weight: 3,
  },
  {
    city: 'Banepa',
    area: 'Banepa Bazaar',
    lat: 27.6297,
    lon: 85.5215,
    rent: 6500,
    weight: 4,
  },
  {
    city: 'Banepa',
    area: 'Chandeshwori',
    lat: 27.633,
    lon: 85.51,
    rent: 5500,
    weight: 2,
  },
  {
    city: 'Banepa',
    area: 'Dhulikhel Road',
    lat: 27.624,
    lon: 85.538,
    rent: 6000,
    weight: 3,
  },
] as const;

const FACILITY_NAMES = [
  'WiFi',
  'Water supply',
  'Attached bathroom',
  'Kitchen',
  'Balcony',
  'Rooftop',
  'Washing machine',
  'CCTV',
];

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

// A random number generator that always gives the same sequence for the same seed.
function makeRandom(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = makeRandom(20261216);

const pick = <T>(items: readonly T[]): T =>
  items[Math.floor(random() * items.length)]!;
const between = (min: number, max: number) =>
  Math.floor(min + random() * (max - min + 1));
// Two different entries joined into one text, so a sentence is never repeated.
function twoDifferent(items: readonly string[]): string {
  const first = pick(items);
  return `${first} ${pick(items.filter((item) => item !== first))}`;
}
const chance = (probability: number) => random() < probability;
const roundTo = (value: number, step: number) =>
  Math.round(value / step) * step;

// One entry per weight point (Thamel has weight 4, so it appears 4 times), shuffled once.
// Room number i takes entry i, so the spread between areas follows the weights exactly.
const AREA_SLOTS = AREAS.flatMap((area) =>
  Array<(typeof AREAS)[number]>(area.weight).fill(area),
).sort(() => random() - 0.5);
const pickArea = (index: number) => AREA_SLOTS[index % AREA_SLOTS.length]!;

async function ask(question: string): Promise<boolean> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(question);
  rl.close();
  return answer.trim().toLowerCase().startsWith('y');
}

// ---------------------------------------------------------------------------
// Building one sample room
// ---------------------------------------------------------------------------

type Spot = { lat: number; lon: number };

// A real road junction near the middle of an area, so the room always has a road beside it.
function junctionsNear(
  graph: ReturnType<typeof loadRoadGraph>,
  centre: Spot,
  radiusKm: number,
): Spot[] {
  const found: Spot[] = [];
  for (let i = 0; i < graph.lat.length; i++) {
    const spot = { lat: graph.lat[i]!, lon: graph.lon[i]! };
    if (distanceKm(centre, spot) <= radiusKm) found.push(spot);
  }
  return found;
}

const TITLES = {
  room: [
    'Bright room',
    'Quiet room',
    'Cosy room',
    'Sunny room',
    'Clean single room',
  ],
  flat: ['Spacious flat', 'Family flat', 'Modern flat', 'Well-kept flat'],
  house: ['Independent house', 'Family house', 'House with garden'],
};

const DESCRIPTIONS = [
  'Close to the main road and the bus stop. Water and electricity are reliable.',
  'Peaceful neighbourhood with shops and a vegetable market nearby.',
  'Easy to reach by public transport. Suitable for students and working people.',
  'Clean and well kept, with a friendly landlord who lives in the building.',
  'Good sunlight and ventilation. Walking distance to cafes and a pharmacy.',
];

// Said on every sample room, so nobody tries to rent one. Also credits the photo site.
const SAMPLE_NOTE =
  'Sample listing, not available to rent. Photos from Pexels.';

function buildListing(graph: ReturnType<typeof loadRoadGraph>, index: number) {
  const place = pickArea(index);
  const junctions = junctionsNear(graph, place, 0.6);
  const spot =
    junctions.length > 0 ? pick(junctions) : { lat: place.lat, lon: place.lon };

  const propertyType: 'room' | 'flat' | 'house' = chance(0.55)
    ? 'room'
    : chance(0.78)
      ? 'flat'
      : 'house';
  const bedrooms =
    propertyType === 'room'
      ? 1
      : propertyType === 'flat'
        ? between(1, 3)
        : between(3, 5);
  // Size grows with the number of bedrooms, so a 3-bedroom flat is never smaller than a 1-bedroom one.
  const sizeSqft =
    propertyType === 'room'
      ? between(110, 260)
      : propertyType === 'flat'
        ? bedrooms * 260 + between(0, 240)
        : bedrooms * 360 + between(0, 300);

  // Rent depends on the area and the kind of place, with some random variation.
  const typeFactor =
    propertyType === 'room'
      ? 1
      : propertyType === 'flat'
        ? 1.8 + bedrooms * 0.5
        : 4;
  const furnishing = pick(['none', 'semi', 'full'] as const);
  const furnishingFactor =
    furnishing === 'full' ? 1.15 : furnishing === 'semi' ? 1.05 : 1;
  const rentPrice = roundTo(
    place.rent * typeFactor * furnishingFactor * (0.85 + random() * 0.3),
    500,
  );

  // flats mention their size in the title, e.g. "Modern flat in Thamel, 2 BHK"
  const sizeNote = propertyType === 'flat' ? `, ${bedrooms} BHK` : '';
  return {
    title: `${pick(TITLES[propertyType])} in ${place.area}${sizeNote}`,
    description: `${twoDifferent(DESCRIPTIONS)} ${SAMPLE_NOTE}`,
    propertyType,
    bedrooms,
    sizeSqft,
    furnishing,
    parking: pick(['none', 'none', 'bike', 'bike', 'car', 'both'] as const),
    smokingAllowed: chance(0.25),
    alcoholAllowed: chance(0.3),
    petsAllowed: chance(0.35),
    rentPrice,
    city: place.city,
    area: place.area,
    // a few metres of random shift so rooms do not stack exactly on a junction
    latitude: spot.lat + (random() - 0.5) * 0.0004,
    longitude: spot.lon + (random() - 0.5) * 0.0004,
    showExactLocation: chance(0.3),
    availableFrom: Temporal.Now.plainDateISO().add({ days: between(0, 30) }),
    // sample rooms stay visible for three months
    status: 'active' as const,
    expiresAt: Temporal.Now.instant().add({ hours: 24 * 90 }),
    photoCount: between(3, 4),
  };
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

async function findSeedOwner() {
  return db.orm.public.User.where({ clerkId: SEED_OWNER_CLERK_ID }).first();
}

// Deletes the sample rooms (their photos and facility links go with them) and the sample owner.
async function clear() {
  const owner = await findSeedOwner();
  if (!owner) {
    console.log('No sample rooms found. Nothing to remove.');
    return;
  }
  const rooms = await db.orm.public.Listing.where({ ownerId: owner.id }).all();
  for (const room of rooms) {
    await db.orm.public.Listing.where({ id: room.id }).deleteAll();
  }
  await db.orm.public.User.where({ id: owner.id }).deleteAll();
  console.log(`Removed ${rooms.length} sample rooms.`);
}

async function seed(skipQuestion: boolean) {
  if (await findSeedOwner()) {
    console.log(
      'Sample rooms are already in the database. Run "pnpm seed:clear" first to replace them.',
    );
    return;
  }

  const { total } = await db.orm.public.Listing.aggregate((a) => ({
    total: a.count(),
  }));
  if (total > 0 && !skipQuestion) {
    const go = await ask(
      `The database already has ${total} listing(s). Add ${ROOM_COUNT} sample rooms next to them? (y/N) `,
    );
    if (!go) {
      console.log('Cancelled. Nothing was added.');
      return;
    }
  }

  const apiKey = process.env['PEXELS_API_KEY'];
  if (!apiKey) {
    console.log(
      'Add PEXELS_API_KEY to server/.env first. Free key: https://www.pexels.com/api/',
    );
    return;
  }
  // Fetched before anything is saved, so a wrong key leaves the database as it was.
  const pools = await loadPools(apiKey);
  const graph = loadRoadGraph(env.graphFile);

  // Make sure the facilities exist, then remember their ids.
  const facilityIds: string[] = [];
  for (const name of FACILITY_NAMES) {
    const existing = await db.orm.public.Facility.where({ name }).first();
    const facility =
      existing ?? (await db.orm.public.Facility.create({ name }));
    facilityIds.push(facility.id);
  }

  const owner = await db.orm.public.User.create({
    clerkId: SEED_OWNER_CLERK_ID,
  });

  const perCity: Record<string, number> = {};
  for (let i = 0; i < ROOM_COUNT; i++) {
    const { photoCount, ...fields } = buildListing(graph, i);
    const photos = pickPhotos(pools, fields.propertyType, i, photoCount);
    const listing = await db.orm.public.Listing.create({
      ownerId: owner.id,
      ...fields,
    });

    for (const [order, url] of photos.entries()) {
      await db.orm.public.ListingMedia.create({
        listingId: listing.id,
        url,
        mediaType: 'image',
        sortOrder: order,
      });
    }
    const chosen = [...facilityIds]
      .sort(() => random() - 0.5)
      .slice(0, between(2, 5));
    for (const facilityId of chosen) {
      await db.orm.public.ListingFacility.create({
        listingId: listing.id,
        facilityId,
      });
    }
    perCity[fields.city] = (perCity[fields.city] ?? 0) + 1;
  }

  // Every room needs its fair price, which depends on the other rooms, so it is done last.
  await new PricingService().refreshAll();

  console.log(`Added ${ROOM_COUNT} sample rooms:`, perCity);
}

async function main() {
  if (/_test\b/.test(env.databaseUrl)) {
    throw new Error(
      'Refusing to run: this is a test database (its name ends in "_test").',
    );
  }
  const args = process.argv.slice(2);
  if (args.includes('--clear')) await clear();
  else await seed(args.includes('--yes'));
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
