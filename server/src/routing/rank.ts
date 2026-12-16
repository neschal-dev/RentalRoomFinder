import { buildReverseAdjacency, shortestTimes } from './dijkstra.js';
import { nearestNode, type GridIndex } from './grid-index.js';

// A listing that may be ranked: its id and where it stands.
export type Candidate = { id: string; lat: number; lon: number };

// One place in the ranked list. minutes is null when we could not work out a travel time.
export type Ranked = { id: string; minutes: number | null };

// A room can be a bit further from the nearest road junction than a plain point on the map,
// so listings are allowed to snap up to this far (a destination uses a stricter limit).
export const LISTING_SNAP_KM = 1;

// Ranks listings by travel time TO the destination, nearest first, and returns the first `needed`.
//
// Steps:
//  1. Snap every listing to its nearest road junction and remember which listings share a junction.
//  2. Run Dijkstra outward from the destination. It finishes junctions in order of travel time, so
//     the listings come out already sorted, and the search stops as soon as `needed` are found.
//  3. If the search ends before `needed` listings were found (the rest are unreachable or too far
//     from any road), they are added at the end with minutes = null, in the order they were given.
export function rankByTravelTime(
  grid: GridIndex,
  adjacency: ReturnType<typeof buildReverseAdjacency>,
  destinationJunction: number,
  candidates: Candidate[],
  needed: number,
): Ranked[] {
  // Step 1: junction number -> the listings standing at that junction
  const atJunction = new Map<number, Candidate[]>();
  for (const candidate of candidates) {
    const snapped = nearestNode(
      grid,
      candidate.lat,
      candidate.lon,
      LISTING_SNAP_KM,
    );
    if (snapped === null) continue;
    const bucket = atJunction.get(snapped.index);
    if (bucket) bucket.push(candidate);
    else atJunction.set(snapped.index, [candidate]);
  }

  // Step 2: Dijkstra, collecting listings as their junctions are finished
  const ranked: Ranked[] = [];
  const found = new Set<string>();
  shortestTimes(adjacency, destinationJunction, (junction, minutes) => {
    for (const candidate of atJunction.get(junction) ?? []) {
      ranked.push({ id: candidate.id, minutes: Math.round(minutes) });
      found.add(candidate.id);
    }
    return ranked.length >= needed;
  });

  // Step 3: the ones without a travel time go last
  for (const candidate of candidates) {
    if (ranked.length >= needed) break;
    if (!found.has(candidate.id))
      ranked.push({ id: candidate.id, minutes: null });
  }
  return ranked;
}
