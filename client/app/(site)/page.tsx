import { Suspense } from "react";
import { CategoryTabs } from "@/components/category-tabs";
import { FloatingMap } from "@/components/map/floating-map";
import { HeroSearch } from "@/components/search/hero-search";
import { ListingRow } from "@/components/listing-row";
import { fetchSearch } from "@/lib/server-data";
import { CITIES } from "@/lib/listings";

// The front page: categories, then rows of places, newest first and then one row per city.
// The search pill is in the header, so it is always one click away.
export default function Home() {
  return (
    <main className="mx-auto w-full max-w-[100rem] flex-1 px-4 pb-24 sm:px-6">
      <h1 className="mx-auto mt-8 max-w-3xl text-balance text-center text-3xl font-bold tracking-tight sm:mt-12 sm:text-5xl sm:leading-[1.1]">
        Find a place to rent in {CITIES.slice(0, -1).join(", ")} and{" "}
        {CITIES.at(-1)}
      </h1>
      <p className="mx-auto mt-3 max-w-xl text-center text-muted-foreground">
        Rooms, flats and houses posted by owners. Pick where you need to get to
        and see the quickest places first.
      </p>

      <div className="mx-auto mt-8 max-w-5xl">
        <Suspense fallback={<div className="h-[4.5rem] rounded-full border border-border" />}>
          <HeroSearch />
        </Suspense>
      </div>

      <div className="mt-6 flex justify-center overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <Suspense fallback={<div className="h-[4.25rem]" />}>
          <CategoryTabs />
        </Suspense>
      </div>

      <Suspense
        fallback={<p className="mt-10 text-muted-foreground">Loading places…</p>}
      >
        <Rows />
      </Suspense>
    </main>
  );
}

async function Rows() {
  // One request for the newest places and one per city, all at the same time.
  const [latest, ...byCity] = await Promise.all([
    fetchSearch(new URLSearchParams({ sort: "newest" })),
    ...CITIES.map((city) =>
      fetchSearch(new URLSearchParams({ city, sort: "newest" })),
    ),
  ]);

  if (!latest.ok) return <p className="mt-10 text-danger">{latest.message}</p>;
  if (latest.data.items.length === 0) {
    return (
      <p className="mt-10 text-muted-foreground">
        Nothing has been posted yet. Be the first to post a place.
      </p>
    );
  }

  return (
    <>
      <FloatingMap listings={latest.data.items} label="Newly posted" />
      <ListingRow
        title="Newly posted"
        href="/listings"
        listings={latest.data.items.slice(0, 10)}
      />
      {CITIES.map((city, i) => {
        const result = byCity[i];
        if (!result?.ok || result.data.items.length === 0) return null;
        return (
          <ListingRow
            key={city}
            title={`Places in ${city}`}
            href={`/listings?city=${city}`}
            listings={result.data.items.slice(0, 10)}
          />
        );
      })}
    </>
  );
}
