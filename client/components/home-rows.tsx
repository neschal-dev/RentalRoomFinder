"use client";

import { useEffect, useState } from "react";
import { ListingRow } from "@/components/listing-row";
import type { ListingCard } from "@/lib/listings";
import { nearestCity } from "@/lib/nearest-city";

// Remembers the city from the last visit, so the page is right before the browser answers.
const KEY = "findmeaplace:city";

// The front page's rows. When the browser tells us where the visitor is, their city moves to
// the top. The browser asks for permission the first time; if they say no, nothing changes.
export function HomeRows({
  latest,
  cities,
}: {
  latest: ListingCard[];
  cities: { city: string; listings: ListingCard[] }[];
}) {
  const [near, setNear] = useState<string | null>(null);

  useEffect(() => {
    try {
      // Reading the browser's storage has to wait until the page is in the browser.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNear(localStorage.getItem(KEY));
    } catch {
      // Storage can be blocked. Then we simply ask again.
    }
    navigator.geolocation?.getCurrentPosition(
      ({ coords }) => {
        const city = nearestCity(coords.latitude, coords.longitude);
        setNear(city);
        try {
          if (city) localStorage.setItem(KEY, city);
          else localStorage.removeItem(KEY);
        } catch {}
      },
      () => {}, // refused or unavailable: keep the usual order
      // A position from the last ten minutes is good enough to pick a city.
      { maximumAge: 10 * 60 * 1000, timeout: 10000 },
    );
  }, []);

  const mine = cities.find((c) => c.city === near);
  const cityRow = (
    { city, listings }: { city: string; listings: ListingCard[] },
    title: string,
  ) => (
    <ListingRow
      key={city}
      title={title}
      href={`/listings?city=${city}`}
      listings={listings}
    />
  );

  return (
    <>
      {mine && cityRow(mine, `Places near you in ${mine.city}`)}
      <ListingRow
        key="newest"
        title="Newly posted"
        href="/listings"
        listings={latest}
      />
      {cities
        .filter((c) => c !== mine)
        .map((c) => cityRow(c, `Places in ${c.city}`))}
    </>
  );
}
