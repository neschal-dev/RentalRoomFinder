"use client";

import dynamic from "next/dynamic";
import type { ResultsMapProps } from "./results-map-inner";

// Loaded only in the browser, like the other maps.
const Inner = dynamic(() => import("./results-map-inner"), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-muted" />,
});

export function ResultsMap(props: ResultsMapProps) {
  return (
    <div
      role="region"
      aria-label="Map of the results"
      className="isolate size-full overflow-hidden"
    >
      <Inner {...props} />
    </div>
  );
}
