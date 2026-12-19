// Turns the answer of the Photon search service into the short list our site shows.
// Photon returns GeoJSON: a list of "features", each with a point and some properties.

// The area we serve: the Kathmandu valley and Banepa. Anything outside is dropped.
export const VALLEY = { west: 85.15, south: 27.55, east: 85.62, north: 27.85 };

export type PlaceSuggestion = {
  name: string; // "Tribhuvan University"
  detail: string; // "Kirtipur, Kathmandu" - helps tell two places with one name apart
  latitude: number;
  longitude: number;
};

type PhotonFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: Record<string, unknown>;
};

const text = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

// `body` is the parsed JSON from Photon. Anything unexpected is skipped instead of crashing,
// because the answer comes from another server and we do not control its shape.
export function mapPhoton(body: unknown, limit = 8): PlaceSuggestion[] {
  const features = (body as { features?: PhotonFeature[] } | null)?.features;
  if (!Array.isArray(features)) return [];

  const seen = new Set<string>();
  const out: PlaceSuggestion[] = [];

  for (const feature of features) {
    const props = feature.properties ?? {};
    const name = text(props['name']);
    const coordinates = feature.geometry?.coordinates;
    if (!name || !coordinates) continue;

    const [longitude, latitude] = coordinates;
    if (typeof latitude !== 'number' || typeof longitude !== 'number') continue;
    const inside =
      longitude >= VALLEY.west &&
      longitude <= VALLEY.east &&
      latitude >= VALLEY.south &&
      latitude <= VALLEY.north;
    if (!inside) continue;

    // "Kirtipur, Kathmandu": the nearby names that are not the place's own name, without repeats.
    const detail = [
      text(props['locality']),
      text(props['district']),
      text(props['city']),
      text(props['county']),
    ]
      .filter((part, i, all) => part && part !== name && all.indexOf(part) === i)
      .slice(0, 2)
      .join(', ');

    // The same name at nearly the same spot (a hospital drawn twice) is shown once.
    const key = `${name.toLowerCase()}|${latitude.toFixed(3)}|${longitude.toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);

    out.push({
      name,
      detail,
      latitude: Number(latitude.toFixed(5)),
      longitude: Number(longitude.toFixed(5)),
    });
    if (out.length >= limit) break;
  }
  return out;
}
