// Places a tenant often needs to get to. Picking one fills in the destination of the search.
// Coordinates are the middle of each place; the server snaps them to the nearest road.
export type Destination = { name: string; latitude: number; longitude: number };

export const DESTINATION_PRESETS: Destination[] = [
  {
    name: "Tribhuvan University, Kirtipur",
    latitude: 27.6806,
    longitude: 85.2897,
  },
  { name: "Ratna Park", latitude: 27.706, longitude: 85.3152 },
  { name: "Thamel", latitude: 27.7154, longitude: 85.3123 },
  { name: "New Baneshwor", latitude: 27.6915, longitude: 85.3425 },
  { name: "Patan Durbar Square", latitude: 27.6727, longitude: 85.3252 },
  { name: "Airport (Gaushala)", latitude: 27.6966, longitude: 85.3591 },
  { name: "Bhaktapur Durbar Square", latitude: 27.6722, longitude: 85.4298 },
  { name: "Banepa Bazaar", latitude: 27.6297, longitude: 85.5215 },
];

// Is a destination in the URL one of the presets? Then we can show its name.
// A pinned spot on the map has no name, so it is called "your pinned spot".
export function destinationName(latitude: number, longitude: number): string {
  const preset = DESTINATION_PRESETS.find(
    (place) =>
      Math.abs(place.latitude - latitude) < 0.0002 &&
      Math.abs(place.longitude - longitude) < 0.0002,
  );
  return preset?.name ?? "your pinned spot";
}
