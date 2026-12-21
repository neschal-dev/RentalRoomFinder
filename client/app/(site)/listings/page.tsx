import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, SearchX } from "lucide-react";
import { SearchStrip } from "@/components/search/search-strip";
import { ResultsView } from "@/components/results-view";
import { buttonVariants } from "@/components/ui/button";
import { fetchSearch } from "@/lib/server-data";
import { capitalize } from "@/lib/listings";
import { destinationName } from "@/lib/destinations";

export const metadata = { title: "Find a place · FindMeAPlace" };

type Params = Record<string, string | string[] | undefined>;

// The filters that can be in the URL, e.g. /listings?city=Banepa&maxPrice=15000
const FILTER_KEYS = [
  "city",
  "area",
  "propertyType",
  "minPrice",
  "maxPrice",
  "bedrooms",
  "furnishing",
  "parking",
  "petsAllowed",
  "destLat",
  "destLng",
  "maxTravelMinutes",
  "sort",
  "page",
];

// Reads one value from the URL as plain text ("" when missing).
function one(params: Params, key: string): string {
  const value = params[key];
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

// The search results. The frame shows at once; the results stream in behind Suspense,
// because they depend on the URL (searchParams), which is only known at request time.
export default function ListingsPage({ searchParams }: PageProps<"/listings">) {
  return (
    <main className="mx-auto w-full max-w-[100rem] flex-1 px-4 pb-16 sm:px-6">
      <Suspense fallback={<div className="h-[5.5rem]" />}>
        <SearchStrip />
      </Suspense>
      <Suspense
        fallback={<p className="pt-6 text-muted-foreground">Loading places…</p>}
      >
        <Results searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Results({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;

  // Keep only the filters that have a value.
  const values: Record<string, string> = {};
  for (const key of FILTER_KEYS) {
    if (one(params, key)) values[key] = one(params, key);
  }
  // With a destination the server sorts by travel time and refuses any other sort,
  // so the sort is left out. Half a destination (only one of the two numbers) is ignored.
  const hasDestination = Boolean(values.destLat && values.destLng);
  if (hasDestination) delete values.sort;
  else {
    delete values.destLat;
    delete values.destLng;
    delete values.maxTravelMinutes;
  }
  const query = new URLSearchParams(values);
  const result = await fetchSearch(query);

  // The same search without the destination (for the "Remove destination" link).
  const withoutDestination = new URLSearchParams(query);
  withoutDestination.delete("destLat");
  withoutDestination.delete("destLng");
  withoutDestination.delete("maxTravelMinutes");
  withoutDestination.delete("page");
  // The name shown for the destination comes from the address ("dn"), which only the page uses.
  // The server never sees it, because it is not one of the filters above.
  const destination = hasDestination
    ? one(params, "dn") ||
      destinationName(Number(values.destLat), Number(values.destLng))
    : null;

  // Link to another page, keeping the filters.
  const pageHref = (page: number) => {
    const next = new URLSearchParams(query);
    next.set("page", String(page));
    return `/listings?${next}`;
  };

  // "Rooms in Banepa", "Flats", "Places to rent" ...
  const kind = values.propertyType
    ? `${capitalize(values.propertyType)}s`
    : "Places";
  const heading = values.city ? `${kind} in ${values.city}` : `${kind} to rent`;

  // "top" and "bottom" are handed to a client component as props, so each gets a fixed key.
  const top = (
    <div key="results-top" className="mb-5 mt-4">
      <h1 className="text-2xl font-bold tracking-tight sm:text-[1.7rem]">
        {heading}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {result.ok &&
          `${result.data.total} ${result.data.total === 1 ? "place" : "places"}`}
        {destination && (
          <>
            {result.ok && " · "}Quickest to reach {destination} first.{" "}
            <Link
              href={`/listings?${withoutDestination}`}
              className="font-semibold text-foreground underline underline-offset-4"
            >
              Remove destination
            </Link>
          </>
        )}
      </p>
    </div>
  );

  if (!result.ok) {
    return (
      <>
        {top}
        <p className="rounded-xl bg-danger-soft p-4 text-danger">
          {result.message}
        </p>
      </>
    );
  }

  if (result.data.items.length === 0) {
    return (
      <>
        {top}
        <div className="flex flex-col items-center gap-3 px-6 py-20 text-center">
          <SearchX
            className="size-10 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="text-xl font-bold">No places match these filters</p>
          <p className="max-w-sm text-muted-foreground">
            Try a higher rent, another city, or fewer filters.
          </p>
          <Link
            href="/listings"
            className={buttonVariants({ variant: "outline" })}
          >
            Clear filters
          </Link>
        </div>
      </>
    );
  }

  const bottom =
    result.data.totalPages > 1 ? (
      <nav
        key="results-bottom"
        className="mt-12 flex items-center justify-center gap-4 text-sm"
        aria-label="Pages"
      >
        {result.data.page > 1 && (
          <Link
            href={pageHref(result.data.page - 1)}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ChevronLeft /> Previous
          </Link>
        )}
        <span className="text-muted-foreground">
          Page {result.data.page} of {result.data.totalPages}
        </span>
        {result.data.page < result.data.totalPages && (
          <Link
            href={pageHref(result.data.page + 1)}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Next <ChevronRight />
          </Link>
        )}
      </nav>
    ) : null;

  return (
    <ResultsView
      listings={result.data.items}
      destination={
        hasDestination
          ? {
              latitude: Number(values.destLat),
              longitude: Number(values.destLng),
            }
          : null
      }
      top={top}
      bottom={bottom}
    />
  );
}
