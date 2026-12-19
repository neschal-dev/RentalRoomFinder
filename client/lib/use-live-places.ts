"use client";

import axios from "axios";
import { useEffect, useState } from "react";
import { DEMO } from "@/lib/demo";
import type { Place } from "@/lib/places";

const baseURL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

// What GET /places/search sends for each place.
type Found = {
  name: string;
  detail: string;
  latitude: number;
  longitude: number;
};

// Real places from the map data (OpenStreetMap), fetched from our server as the person types.
// The server asks the search service, so the browser never talks to it directly.
//
// Waiting 250 ms after the last key means typing "kirtipur" sends one request, not eight.
// If the request fails, the result is just an empty list and the built-in places still work.
export function useLivePlaces(text: string): Place[] {
  // Remember which text the answer is for, so an old answer is never shown for new text.
  const [answer, setAnswer] = useState<{ for: string; places: Place[] }>({
    for: "",
    places: [],
  });
  const query = text.trim();

  useEffect(() => {
    if (DEMO || query.length < 2) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { data } = await axios.get<Found[]>(`${baseURL}/places/search`, {
          params: { q: query },
          signal: controller.signal,
          timeout: 6000,
        });
        setAnswer({
          for: query,
          places: data.map((f) => ({
            name: f.name,
            kind: "place" as const,
            latitude: f.latitude,
            longitude: f.longitude,
            detail: f.detail || undefined,
          })),
        });
      } catch {
        // Cancelled by newer typing, or the server is not reachable: show nothing extra.
      }
    }, 250);

    // Typing again cancels the waiting request.
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return answer.for === query ? answer.places : [];
}

// Our own list first, then live places that are not the same place twice. A live result
// is the same place when its name is already in our list, or it sits within ~150 m of one.
export function mergePlaces(local: Place[], live: Place[], max = 8): Place[] {
  const merged = [...local];
  for (const found of live) {
    const same = merged.some(
      (p) =>
        p.name.toLowerCase() === found.name.toLowerCase() ||
        (p.kind === "place" &&
          Math.abs(p.latitude! - found.latitude!) < 0.0015 &&
          Math.abs(p.longitude! - found.longitude!) < 0.0015),
    );
    if (!same) merged.push(found);
  }
  return merged.slice(0, max);
}
