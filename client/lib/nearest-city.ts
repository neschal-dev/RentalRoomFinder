import { CITIES } from "@/lib/listings";

type City = (typeof CITIES)[number];

// The middle of each city we cover.
const CENTRES: Record<City, [latitude: number, longitude: number]> = {
  Kathmandu: [27.7172, 85.324],
  Bhaktapur: [27.6722, 85.4298],
  Banepa: [27.6297, 85.5215],
};

// Further than this from every centre, the visitor is not in any of our cities.
const MAX_KM = 20;

// Straight-line distance, flat-earth style: accurate enough over a few kilometres.
function km(lat1: number, lon1: number, lat2: number, lon2: number) {
  const x = (lon2 - lon1) * 111.32 * Math.cos((lat1 * Math.PI) / 180);
  const y = (lat2 - lat1) * 110.57;
  return Math.hypot(x, y);
}

// The covered city closest to this point, or null when all of them are far away.
export function nearestCity(latitude: number, longitude: number): City | null {
  let best: City | null = null;
  let bestKm = MAX_KM;
  for (const city of CITIES) {
    const distance = km(latitude, longitude, ...CENTRES[city]);
    if (distance <= bestKm) {
      best = city;
      bestKm = distance;
    }
  }
  return best;
}
