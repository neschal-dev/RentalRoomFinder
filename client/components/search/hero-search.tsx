"use client";

import { Search } from "lucide-react";
import { useSearchParams } from "next/navigation";
import {
  useSearchSheet,
  type SearchSection,
} from "@/components/search/search-provider";
import { stateFromParams, summarize } from "@/lib/search-state";
import { cn } from "@/lib/utils";

// The big search bar on the front page: Where | Type | Travel to | Highest rent | Search.
// Each part opens the search pop-up already scrolled to that part, so there are no
// browser dropdowns or number boxes, and the pop-up is the same one the header uses.
export function HeroSearch() {
  const { open } = useSearchSheet();
  const params = useSearchParams();
  const state = stateFromParams((k) => params.get(k));
  const s = summarize(state);

  const parts: { id: SearchSection; label: string; value: string; empty: boolean }[] = [
    { id: "where", label: "Where", value: s.where, empty: !state.city },
    { id: "type", label: "Type", value: s.type, empty: !state.propertyType },
    {
      id: "travel",
      label: "Travel to",
      value: s.travel ?? "Add a destination",
      empty: !state.destination,
    },
    { id: "rent", label: "Highest rent", value: s.rent, empty: !state.maxPrice },
  ];

  return (
    <div className="flex flex-col gap-1 rounded-3xl border border-border bg-card p-1.5 shadow-lg sm:flex-row sm:items-center sm:gap-0 sm:rounded-full">
      {parts.map((part, i) => (
        <div key={part.id} className="flex min-w-0 flex-1 items-center">
          {i > 0 && <span className="hidden h-8 w-px shrink-0 bg-border sm:block" />}
          <button
            type="button"
            onClick={() => open(part.id)}
            className="flex min-w-0 flex-1 cursor-pointer flex-col justify-center rounded-2xl px-6 py-3 text-left transition-colors hover:bg-muted sm:rounded-full"
          >
            <span className="text-xs font-bold">{part.label}</span>
            <span
              className={cn(
                "truncate text-sm",
                part.empty ? "text-muted-foreground" : "font-medium",
              )}
            >
              {part.value}
            </span>
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => open("top")}
        aria-label="Search"
        className="flex h-14 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-6 text-primary-foreground transition-colors hover:bg-primary/85 sm:w-14 sm:px-0"
      >
        <Search className="size-5" />
        <span className="font-semibold sm:hidden">Search</span>
      </button>
    </div>
  );
}
