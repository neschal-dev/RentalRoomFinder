// Everything a tenant can set in the search, kept together in one object.
// It is turned into the page address by toQuery(), and back by stateFromParams().
export type SearchState = {
  city: string;
  propertyType: string;
  minPrice: string; // digits only, "" when not set
  maxPrice: string;
  area: string;
  bedrooms: number; // 0 means "any"
  furnishing: string;
  parking: string;
  pets: boolean;
  sort: string;
  // `name` is only for showing ("Near Thamel"); the server uses the two numbers.
  destination: { latitude: number; longitude: number; name?: string } | null;
  maxMinutes: number; // only rooms within this many minutes; 0 means no limit
};

export const EMPTY_SEARCH: SearchState = {
  city: "",
  propertyType: "",
  minPrice: "",
  maxPrice: "",
  area: "",
  bedrooms: 0,
  furnishing: "",
  parking: "",
  pets: false,
  sort: "newest",
  destination: null,
  maxMinutes: 0,
};

// Reads the filters out of the page address. `get` is searchParams.get.
export function stateFromParams(
  get: (key: string) => string | null,
): SearchState {
  const lat = Number(get("destLat"));
  const lng = Number(get("destLng"));
  const hasDestination =
    get("destLat") && get("destLng") && !isNaN(lat) && !isNaN(lng);
  return {
    city: get("city") ?? "",
    propertyType: get("propertyType") ?? "",
    minPrice: get("minPrice") ?? "",
    maxPrice: get("maxPrice") ?? "",
    area: get("area") ?? "",
    bedrooms: Number(get("bedrooms") ?? 0) || 0,
    furnishing: get("furnishing") ?? "",
    parking: get("parking") ?? "",
    pets: get("petsAllowed") === "true",
    sort: get("sort") || "newest",
    destination: hasDestination
      ? { latitude: lat, longitude: lng, name: get("dn") ?? undefined }
      : null,
    maxMinutes: Number(get("maxTravelMinutes") ?? 0) || 0,
  };
}

// Builds /listings?... from the state. Only filters that are set go into the address.
export function toQuery(state: SearchState): URLSearchParams {
  const query = new URLSearchParams();
  if (state.city) query.set("city", state.city);
  if (state.propertyType) query.set("propertyType", state.propertyType);
  if (state.area.trim()) query.set("area", state.area.trim());
  if (state.minPrice) query.set("minPrice", state.minPrice);
  if (state.maxPrice) query.set("maxPrice", state.maxPrice);
  if (state.bedrooms) query.set("bedrooms", String(state.bedrooms));
  if (state.furnishing) query.set("furnishing", state.furnishing);
  if (state.parking) query.set("parking", state.parking);
  if (state.pets) query.set("petsAllowed", "true");
  if (state.destination) {
    // A destination sorts by travel time by itself, so no sort is sent with it.
    query.set("destLat", state.destination.latitude.toFixed(5));
    query.set("destLng", state.destination.longitude.toFixed(5));
    if (state.destination.name) query.set("dn", state.destination.name);
    if (state.maxMinutes)
      query.set("maxTravelMinutes", String(state.maxMinutes));
  } else if (state.sort !== "newest") {
    query.set("sort", state.sort);
  }
  return query;
}

// How many filters from the "More filters" part are set (for the badge on the Filters button).
export function extraFilterCount(state: SearchState): number {
  return [
    state.area.trim(),
    state.minPrice,
    state.bedrooms,
    state.furnishing,
    state.parking,
    state.pets,
    state.sort !== "newest" && !state.destination,
  ].filter(Boolean).length;
}
