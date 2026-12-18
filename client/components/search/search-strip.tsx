"use client";

import { SlidersHorizontal } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { PlaceSearch } from "@/components/search/place-search";
import { useSearchSheet } from "@/components/search/search-provider";
import { ChoiceChips } from "@/components/ui/controls";
import { extraFilterCount, stateFromParams, toQuery } from "@/lib/search-state";

// The strip above the results: the search box, the Filters button, and, when a place to get to
// is chosen, a row of "within N minutes" choices.
export function SearchStrip() {
  const { open } = useSearchSheet();
  const router = useRouter();
  const params = useSearchParams();
  const state = stateFromParams((k) => params.get(k));
  const count = extraFilterCount(state);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-3 py-4">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <PlaceSearch variant="bar" />
        </div>
        <button
          type="button"
          onClick={() => open()}
          className="flex h-12 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold transition-colors hover:border-foreground"
        >
          <SlidersHorizontal className="size-4" />
          <span className="hidden sm:inline">Filters</span>
          {count > 0 && (
            <span className="flex size-5 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
              {count}
            </span>
          )}
        </button>
      </div>

      {state.destination && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold">Travel time</span>
          <ChoiceChips
            label="Travel time limit"
            value={String(state.maxMinutes)}
            onChange={(v) =>
              router.push(
                `/listings?${toQuery({ ...state, maxMinutes: Number(v) })}`,
              )
            }
            options={[
              { value: "0", label: "Any" },
              { value: "10", label: "Within 10 min" },
              { value: "20", label: "Within 20 min" },
              { value: "30", label: "Within 30 min" },
            ]}
          />
        </div>
      )}
    </div>
  );
}
