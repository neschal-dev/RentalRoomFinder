"use client";

import { createContext, Suspense, useContext, useState, type ReactNode } from "react";
import { SearchSheet } from "@/components/search/search-sheet";

// Lets any button on the page open the search pop-up: the pill in the header, the big pill
// on the front page, and the Filters button. They call open(); the pop-up lives here, once.
export type SearchSection = "top" | "where" | "type" | "rent" | "travel" | "filters";
type Section = SearchSection;
const SearchSheetContext = createContext<{ open: (section?: Section) => void }>({
  open: () => {},
});

export const useSearchSheet = () => useContext(SearchSheetContext);

export function SearchProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ open: boolean; section: Section }>({
    open: false,
    section: "top",
  });

  return (
    <SearchSheetContext.Provider
      value={{ open: (section = "top") => setState({ open: true, section }) }}
    >
      {children}
      {/* The sheet reads the page address, so it sits behind Suspense. */}
      <Suspense fallback={null}>
        <SearchSheet
          open={state.open}
          section={state.section}
          onClose={() => setState((s) => ({ ...s, open: false }))}
        />
      </Suspense>
    </SearchSheetContext.Provider>
  );
}
