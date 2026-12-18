"use client";

import { Search } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useSearchSheet } from "@/components/search/search-provider";
import { stateFromParams, summarize } from "@/lib/search-state";
import { cn } from "@/lib/utils";

// The search button shaped like a pill. It shows what is being searched right now and opens
// the search pop-up when pressed. "compact" sits in the header; "large" is the front page one.
export function SearchPill({ size = "compact" }: { size?: "compact" | "large" }) {
  const { open } = useSearchSheet();
  const pathname = usePathname();
  const params = useSearchParams();
  const state = stateFromParams((k) => params.get(k));
  const s = summarize(state);
  const searching = Boolean(
    state.city || state.propertyType || state.maxPrice || state.destination,
  );

  // The front page has its own big search bar, so the header one is left out there.
  if (size === "compact" && pathname === "/") return null;

  const parts = searching
    ? [s.where, s.travel ? `to ${s.travel}` : s.type, s.rent]
    : null;

  return (
    <button
      type="button"
      onClick={() => open()}
      aria-label="Change your search"
      className={cn(
        "flex w-full cursor-pointer items-center gap-3 rounded-full border border-border bg-card text-left shadow-sm transition-shadow hover:shadow-md",
        size === "compact" ? "h-12 py-1 pl-5 pr-1.5" : "h-16 py-2 pl-7 pr-2",
      )}
    >
      <span className="min-w-0 flex-1 truncate">
        {parts ? (
          <span
            className={cn(
              "flex items-center gap-2.5 font-semibold",
              size === "compact" ? "text-sm" : "text-base",
            )}
          >
            {parts.map((part, i) => (
              <span key={i} className="flex min-w-0 items-center gap-2.5">
                {i > 0 && <span className="h-4 w-px shrink-0 bg-border" />}
                <span className={cn("truncate", i > 0 && "font-medium text-muted-foreground")}>
                  {part}
                </span>
              </span>
            ))}
          </span>
        ) : (
          <span
            className={cn(
              "block truncate font-semibold",
              size === "compact" ? "text-sm" : "text-base",
            )}
          >
            Where do you want to live?
          </span>
        )}
      </span>
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground",
          size === "compact" ? "size-9" : "size-12",
        )}
      >
        <Search className={size === "compact" ? "size-4" : "size-5"} />
      </span>
    </button>
  );
}
