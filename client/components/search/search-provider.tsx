"use client";

import {
  createContext,
  Suspense,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { SearchSheet } from "@/components/search/search-sheet";

// Lets any button on the page open the Filters pop-up. The pop-up lives here, once.
const SearchSheetContext = createContext<{ open: () => void }>({
  open: () => {},
});

export const useSearchSheet = () => useContext(SearchSheetContext);

export function SearchProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <SearchSheetContext.Provider value={{ open: () => setOpen(true) }}>
      {children}
      {/* The sheet reads the page address, so it sits behind Suspense. */}
      <Suspense fallback={null}>
        <SearchSheet open={open} onClose={() => setOpen(false)} />
      </Suspense>
    </SearchSheetContext.Provider>
  );
}
