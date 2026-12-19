// The fair price indicator. It uses KNN ("K nearest neighbours"):
// to judge one listing, find the K listings most like it and look at what they ask.
//
// This file has no database and no framework in it, only plain functions,
// so it is easy to read, easy to test and easy to explain.

import { distanceKm } from '../routing/geo.js';

// ---- The numbers that tune the algorithm (all in one place) ----------------

export const K = 7; // how many neighbours are used
export const MIN_NEIGHBOURS = 3; // fewer than this and we say "not enough data"
export const MAX_KM = 6; // a listing farther than this is never a neighbour
export const BELOW_RATIO = 0.85; // rent under 85% of the benchmark: "below"
export const ABOVE_RATIO = 1.15; // rent over 115% of the benchmark: "above"

// How much each difference matters. A difference of exactly one "unit" in a feature adds
// that feature's weight to the distance. Bigger weight = this feature matters more.
const WEIGHT = {
  place: 1.5, // being 3 km apart is one unit
  bedrooms: 1, // one bedroom more or less is one unit
  size: 0.8, // one size is 40% bigger or smaller is one unit
  furnishing: 0.5, // none -> semi -> full, one step is one unit
  parking: 0.3, // has parking against has none
};
const KM_PER_UNIT = 3;
const SIZE_PER_UNIT = 0.4;

// ---- Types -----------------------------------------------------------------

export type Furnishing = 'none' | 'semi' | 'full';
export type FairPriceLabel = 'below' | 'fair' | 'above' | 'not_enough_data';

// What the algorithm needs to know about a listing.
export type Rentable = {
  propertyType: string;
  bedrooms: number;
  sizeSqft: number | null;
  furnishing: Furnishing;
  hasParking: boolean;
  latitude: number;
  longitude: number;
  rentPrice: number;
};

export type FairPrice = {
  label: FairPriceLabel;
  benchmark: number | null; // the rent the neighbours suggest, in NPR
  neighbours: number; // how many neighbours were used
};

const FURNISHING_STEP: Record<Furnishing, number> = { none: 0, semi: 1, full: 2 };

// ---- Step 1: how different are two listings? -------------------------------

// A small number means "very alike". Zero means identical in every feature we look at.
// Each feature gives one number, the numbers are scaled by their weight, and the result is
// the straight-line (Euclidean) distance: square each part, add them up, take the square root.
export function difference(a: Rentable, b: Rentable): number {
  const km = distanceKm(
    { lat: a.latitude, lon: a.longitude },
    { lat: b.latitude, lon: b.longitude },
  );

  const parts = [
    WEIGHT.place * (km / KM_PER_UNIT),
    WEIGHT.bedrooms * Math.abs(a.bedrooms - b.bedrooms),
    WEIGHT.furnishing *
      Math.abs(FURNISHING_STEP[a.furnishing] - FURNISHING_STEP[b.furnishing]),
    WEIGHT.parking * (a.hasParking === b.hasParking ? 0 : 1),
  ];

  // Size is optional. Compare it only when both listings gave one; otherwise leave it out
  // (not guessing is better than treating "unknown" as "small").
  if (a.sizeSqft && b.sizeSqft) {
    parts.push(
      (WEIGHT.size * Math.abs(Math.log(a.sizeSqft / b.sizeSqft))) /
        SIZE_PER_UNIT,
    );
  }

  return Math.sqrt(parts.reduce((sum, part) => sum + part * part, 0));
}

// ---- Step 2: the middle value ----------------------------------------------

// The median: sort the numbers and take the middle one (the average of the two middle ones
// when there is an even count). One very high or very low rent cannot drag it away.
export function median(values: number[]): number {
  const sorted = [...values].sort((x, y) => x - y);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]!
    : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

// ---- Step 3: put it together -----------------------------------------------

// `others` are the other active listings. The listing being judged must not be in the list
// (otherwise it would be its own neighbour and always look fair).
export function fairPrice(target: Rentable, others: Rentable[]): FairPrice {
  const neighbours = others
    // only the same kind of property, and not too far away
    .filter(
      (other) =>
        other.propertyType === target.propertyType &&
        distanceKm(
          { lat: target.latitude, lon: target.longitude },
          { lat: other.latitude, lon: other.longitude },
        ) <= MAX_KM,
    )
    .map((other) => ({ other, distance: difference(target, other) }))
    .sort((x, y) => x.distance - y.distance)
    .slice(0, K);

  if (neighbours.length < MIN_NEIGHBOURS) {
    return { label: 'not_enough_data', benchmark: null, neighbours: neighbours.length };
  }

  const benchmark = Math.round(median(neighbours.map((n) => n.other.rentPrice)));
  const ratio = target.rentPrice / benchmark;
  const label: FairPriceLabel =
    ratio < BELOW_RATIO ? 'below' : ratio > ABOVE_RATIO ? 'above' : 'fair';

  return { label, benchmark, neighbours: neighbours.length };
}
