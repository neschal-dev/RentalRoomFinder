"use client";

import { LocateFixed } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PLACES } from "@/lib/places";
import { EMPTY_SEARCH, toQuery } from "@/lib/search-state";

const QUICK = [
  "Tribhuvan University, Kirtipur",
  "Thamel",
  "Baneshwor",
  "Kalanki Chowk",
];

// The row of shortcuts under the big search box on the front page.
export function QuickPicks() {
  const router = useRouter();
  const [notice, setNotice] = useState("");

  function pick(name: string) {
    const place = PLACES.find((p) => p.name === name);
    if (!place) return;
    const next =
      place.kind === "place"
        ? {
            ...EMPTY_SEARCH,
            destination: {
              latitude: place.latitude!,
              longitude: place.longitude!,
              name,
            },
          }
        : { ...EMPTY_SEARCH, area: name };
    router.push(`/listings?${toQuery(next)}`);
  }

  function locate() {
    if (!navigator.geolocation)
      return setNotice("This browser cannot share your location.");
    setNotice("Finding you…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const round = (n: number) => Math.round(n * 1000) / 1000;
        router.push(
          `/listings?${toQuery({
            ...EMPTY_SEARCH,
            destination: {
              latitude: round(pos.coords.latitude),
              longitude: round(pos.coords.longitude),
              name: "Your location",
            },
          })}`,
        );
      },
      () =>
        setNotice(
          "We could not get your location. Allow it in your browser, or type a place.",
        ),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  const chip =
    "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-border px-4 text-sm font-medium transition-colors hover:border-foreground";

  return (
    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
      <button type="button" onClick={locate} className={chip}>
        <LocateFixed className="size-4" />
        Use my location
      </button>
      {QUICK.map((name) => (
        <button
          key={name}
          type="button"
          onClick={() => pick(name)}
          className={chip}
        >
          {name.split(",")[0]}
        </button>
      ))}
      {notice && (
        <p className="w-full text-center text-sm text-muted-foreground">
          {notice}
        </p>
      )}
    </div>
  );
}
