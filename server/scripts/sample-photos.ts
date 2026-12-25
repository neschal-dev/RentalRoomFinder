// Finds real room and building photos for the sample listings, from Pexels (free to use).
// Needs a free key from https://www.pexels.com/api/ saved in server/.env as PEXELS_API_KEY.

type Photo = { alt: string; src: { large: string } };

export type PropertyType = 'room' | 'flat' | 'house';

// What we ask Pexels for. "must" are words the photo's description has to contain, so that
// off-topic results (a close-up of a cup, a portrait) are thrown away.
const SEARCHES = {
  bedroom: { query: 'simple bedroom interior', must: /bed|room/i },
  living: {
    query: 'apartment living room',
    must: /living|room|sofa|apartment/i,
  },
  kitchen: { query: 'small kitchen interior', must: /kitchen/i },
  house: { query: 'residential house exterior', must: /house|home|building/i },
  nepal: {
    query: 'Kathmandu residential buildings',
    must: /house|building|apartment/i,
  },
};

// Words that show a photo is not about a place to rent.
const NOT_WANTED = /\b(people|person|man|woman|child|temple|stupa|dog|cat)\b/i;

export type Pools = Record<keyof typeof SEARCHES, string[]>;

// Keeps only the photos that look right and returns their web addresses.
// Example: an "alt" of "Bed in a bright room" passes /bed|room/, "A cup of tea" does not.
export function keepRelevant(photos: Photo[], must: RegExp): string[] {
  return photos
    .filter((p) => must.test(p.alt) && !NOT_WANTED.test(p.alt))
    .map((p) => p.src.large);
}

// Runs the five searches once and returns a "pool" of photo addresses for each.
export async function loadPools(apiKey: string): Promise<Pools> {
  const pools = {} as Pools;
  for (const [name, { query, must }] of Object.entries(SEARCHES)) {
    const url = new URL('https://api.pexels.com/v1/search');
    url.searchParams.set('query', query);
    url.searchParams.set('orientation', 'landscape');
    url.searchParams.set('per_page', '80'); // the most Pexels gives in one request
    const response = await fetch(url, { headers: { Authorization: apiKey } });
    if (!response.ok) {
      throw new Error(
        `Pexels answered ${response.status}. Check PEXELS_API_KEY in .env.`,
      );
    }
    const { photos } = (await response.json()) as { photos: Photo[] };
    pools[name as keyof Pools] = keepRelevant(photos, must);
  }
  // Nepal photos are a bonus, so that pool may be empty. The others are needed.
  for (const name of ['bedroom', 'living', 'kitchen', 'house'] as const) {
    if (pools[name].length === 0) {
      throw new Error(`Pexels returned no usable ${name} photos.`);
    }
  }
  return pools;
}

// Chooses the photos for one listing. The first one is the cover, matching the kind of place,
// then rooms inside, and last a building in Nepal if we found any.
// "index" is the listing's number, so neighbouring listings get different photos.
export function pickPhotos(
  pools: Pools,
  type: PropertyType,
  index: number,
  count: number,
): string[] {
  const at = (pool: string[], offset: number) => pool[offset % pool.length]!;
  const cover = { room: pools.bedroom, flat: pools.living, house: pools.house };
  const inside = [pools.kitchen, pools.bedroom, pools.living];

  const chosen = [at(cover[type], index)];
  for (let k = 0; chosen.length < count - 1; k++) {
    // start further along the pool, so these are not the same pictures used as covers
    chosen.push(at(inside[k % inside.length]!, index + 40 + k));
  }
  const last = pools.nepal.length > 0 ? pools.nepal : pools.kitchen;
  chosen.push(at(last, index));
  return [...new Set(chosen)];
}
