"use client";

import { SlidersHorizontal } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { CategoryTabs } from "@/components/category-tabs";
import { useSearchSheet } from "@/components/search/search-provider";
import { extraFilterCount, stateFromParams } from "@/lib/search-state";

// The row under the header: kinds of places on the left, the Filters button on the right.
export function FilterBar() {
  const { open } = useSearchSheet();
  const params = useSearchParams();
  const count = extraFilterCount(stateFromParams((k) => params.get(k)));

  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-4 md:grid-cols-[1fr_auto_1fr]">
      <div className="hidden md:block" />
      <div className="-mx-1 min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <CategoryTabs />
      </div>
      <button
        type="button"
        onClick={() => open("filters")}
        className="flex h-12 shrink-0 cursor-pointer items-center gap-2 justify-self-end rounded-xl border border-border px-4 text-sm font-semibold transition-colors hover:border-foreground"
      >
        <SlidersHorizontal className="size-4" />
        Filters
        {count > 0 && (
          <span className="flex size-5 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
            {count}
          </span>
        )}
      </button>
    </div>
  );
}
