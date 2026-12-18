"use client";

import { useState, type ReactNode } from "react";
import { ListingCardView } from "@/components/listing-card";
import { FloatingMap } from "@/components/map/floating-map";
import type { ListingCard } from "@/lib/listings";

// The results: a grid of cards using the full width. The map floats at the bottom-right
// (see floating-map.tsx). Hovering a card lights its price pin on the map.
export function ResultsView({
  listings,
  destination,
  top,
  bottom,
}: {
  listings: ListingCard[];
  destination: { latitude: number; longitude: number } | null;
  top: ReactNode; // the heading and count, drawn above the cards
  bottom: ReactNode; // the page links, drawn below the cards
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  return (
    <div className="pb-24">
      {top}
      <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {listings.map((listing) => (
          <ListingCardView
            key={listing.id}
            listing={listing}
            active={listing.id === hoveredId}
            onHover={(on) => setHoveredId(on ? listing.id : null)}
          />
        ))}
      </div>
      {bottom}
      <FloatingMap
        listings={listings}
        destination={destination}
        hoveredId={hoveredId}
        label={`${listings.length} ${listings.length === 1 ? "place" : "places"}`}
      />
    </div>
  );
}
