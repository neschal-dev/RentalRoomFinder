// The places the search box can suggest. There are three kinds:
//   place - somewhere a tenant needs to get to (a college, a bus park, a landmark).
//           Choosing it lists the rooms quickest to reach from there.
//   area  - a neighbourhood. Choosing it lists rooms whose area contains that name.
//   city  - one of the three cities we cover.
// Coordinates of places are approximate (the middle of the place). The server moves them to the
// nearest road, so being a little off, up to about 200 m, makes no difference to travel times.
export type PlaceKind = "place" | "area" | "city";

export type Place = {
  name: string;
  kind: PlaceKind;
  latitude?: number; // only places have coordinates
  longitude?: number;
  detail?: string; // live results only: "Kirtipur, Kathmandu", tells two same-named places apart
};

const place = (name: string, latitude: number, longitude: number): Place => ({
  name,
  kind: "place",
  latitude,
  longitude,
});
const area = (name: string): Place => ({ name, kind: "area" });

export const PLACES: Place[] = [
  { name: "Kathmandu", kind: "city" },
  { name: "Bhaktapur", kind: "city" },
  { name: "Banepa", kind: "city" },

  // Colleges and hospitals
  place("Tribhuvan University, Kirtipur", 27.6806, 85.2897),
  place("Pulchowk Engineering Campus", 27.682, 85.319),
  place("Amrit Science Campus, Thamel", 27.714, 85.311),
  place("Ratna Rajyalaxmi Campus", 27.7058, 85.3167),
  place("TU Teaching Hospital, Maharajgunj", 27.7352, 85.3305),
  place("Patan Hospital, Lagankhel", 27.6683, 85.3217),

  // Landmarks
  place("Ratna Park", 27.706, 85.3152),
  place("Kathmandu Durbar Square", 27.7048, 85.307),
  place("Patan Durbar Square", 27.6727, 85.3252),
  place("Bhaktapur Durbar Square", 27.6722, 85.4298),
  place("Swayambhunath", 27.7149, 85.2904),
  place("Pashupatinath Temple", 27.7109, 85.3488),
  place("Boudhanath Stupa", 27.7215, 85.362),
  place("Airport (Gaushala)", 27.6966, 85.3591),

  // Junctions and bus parks
  place("Kalanki Chowk", 27.6935, 85.2815),
  place("Gongabu Bus Park", 27.7352, 85.3086),
  place("Koteshwor Chowk", 27.6784, 85.3498),
  place("Maitighar", 27.6945, 85.321),
  place("Putalisadak", 27.7078, 85.3215),
  place("Tripureshwor", 27.695, 85.313),
  place("Balkhu", 27.684, 85.301),
  place("Satdobato", 27.6585, 85.3255),
  place("Banepa Bazaar", 27.6297, 85.5215),
  place("Banepa Bus Park", 27.633, 85.52),

  // Neighbourhoods (rooms whose area matches)
  area("Thamel"),
  area("Baneshwor"),
  area("Balaju"),
  area("Chabahil"),
  area("Jawalakhel"),
  area("Kalanki"),
  area("Koteshwor"),
  area("Maharajgunj"),
  area("Lazimpat"),
  area("Naxal"),
  area("Lagankhel"),
  area("Kirtipur"),
  area("Gwarko"),
  area("Thimi"),
  area("Suryabinayak"),
  area("Kausaltar"),
];

// The few places shown when the box is opened and still empty.
export const POPULAR: Place[] = [
  "Tribhuvan University, Kirtipur",
  "Pulchowk Engineering Campus",
  "Ratna Park",
  "Kalanki Chowk",
]
  .map((name) => PLACES.find((p) => p.name === name))
  .filter((p): p is Place => p !== undefined);

// What a suggestion row says it will do.
export const KIND_HINT: Record<PlaceKind, string> = {
  place: "Quickest rooms to reach first",
  area: "Rooms in this area",
  city: "All rooms in this city",
};

// Suggestions for what the tenant has typed so far. A name that starts with the text comes first,
// then a name with a word that starts with it, then a name that contains it anywhere.
// Capital letters and accents are ignored. At most `limit` are returned.
export function suggest(text: string, limit = 6): Place[] {
  const q = text.trim().toLowerCase();
  if (!q) return [];
  const scored: { place: Place; score: number }[] = [];
  for (const p of PLACES) {
    const name = p.name.toLowerCase();
    let score = -1;
    if (name.startsWith(q)) score = 0;
    else if (name.split(/[\s,()]+/).some((word) => word.startsWith(q)))
      score = 1;
    else if (name.includes(q)) score = 2;
    if (score >= 0) scored.push({ place: p, score });
  }
  return scored
    .sort(
      (a, b) => a.score - b.score || a.place.name.localeCompare(b.place.name),
    )
    .slice(0, limit)
    .map((s) => s.place);
}
