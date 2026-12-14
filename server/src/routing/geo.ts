export type LatLon = { lat: number; lon: number };

const EARTH_RADIUS_KM = 6371;

// Distance in km between two points on the earth (haversine formula).
// It treats the earth as a sphere, which is accurate enough for city distances.
export function distanceKm(a: LatLon, b: LatLon): number {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}
