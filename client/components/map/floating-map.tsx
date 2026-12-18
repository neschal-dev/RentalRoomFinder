"use client";

import Link from "next/link";
import {
  GripHorizontal,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Minus,
  Scan,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ResultsMap } from "@/components/map/results-map";
import { formatPrice, type ListingCard } from "@/lib/listings";

// A map that floats at the bottom-right corner, like a video mini-player.
// You can keep browsing while it stays in view, and:
//   - drag its top-left corner to resize it (it cannot be moved to another place),
//   - press the arrows to switch between small and large,
//   - press the corner icon for full screen (Escape comes back),
//   - press the minus to shrink it to a small "Map" button.
// The size you chose is remembered on this device.
type Mode = "open" | "full" | "closed";
type Size = { width: number; height: number };

const SMALL: Size = { width: 340, height: 240 };
const LARGE: Size = { width: 760, height: 540 };
const MIN: Size = { width: 280, height: 200 };
const STORAGE_KEY = "fmap-map-panel";

export function FloatingMap({
  listings,
  destination = null,
  hoveredId = null,
  label,
}: {
  listings: ListingCard[];
  destination?: { latitude: number; longitude: number } | null;
  hoveredId?: string | null; // the card the mouse is over, so its pin lights up
  label: string; // for example "13 places"
}) {
  const [mode, setMode] = useState<Mode>("open");
  // False until the remembered size is read, so a phone never builds a map it then hides.
  const [ready, setReady] = useState(false);
  const [size, setSize] = useState<Size>({ width: 400, height: 300 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const drag = useRef<{ x: number; y: number; size: Size } | null>(null);

  // Read the remembered size once, after the page is shown in the browser. (It cannot be
  // read earlier: the server has no localStorage, and the two pages must match first.)
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
      if (saved?.size) setSize(saved.size);
      // Phones start with the map tucked away, so it never covers the results.
      if (saved?.mode) setMode(saved.mode === "full" ? "open" : saved.mode);
      else if (window.innerWidth < 640) setMode("closed");
    } catch {
      /* storage can be blocked; the default size is fine */
    }
    setReady(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  function remember(next: { mode?: Mode; size?: Size }) {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ mode, size, ...next }),
      );
    } catch {
      /* ignore */
    }
  }

  // Escape leaves full screen.
  useEffect(() => {
    if (mode !== "full") return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMode("open");
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mode]);

  const places = useMemo(
    () =>
      listings.map(({ id, latitude, longitude, rentPrice }) => ({
        id,
        latitude,
        longitude,
        rentPrice,
      })),
    [listings],
  );
  const selected = listings.find((l) => l.id === selectedId) ?? null;

  function change(next: Mode) {
    setMode(next);
    remember({ mode: next });
  }

  // Dragging the top-left corner: moving up and left makes the panel bigger,
  // because the opposite corner (bottom-right) stays where it is.
  function startResize(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, size };
  }
  function moveResize(e: React.PointerEvent) {
    const start = drag.current;
    if (!start) return;
    setSize({
      width: Math.max(MIN.width, start.size.width + (start.x - e.clientX)),
      height: Math.max(MIN.height, start.size.height + (start.y - e.clientY)),
    });
  }
  function endResize() {
    if (drag.current) remember({ size });
    drag.current = null;
  }

  if (!ready) return null;

  if (mode === "closed") {
    return (
      <button
        type="button"
        onClick={() => change("open")}
        className="fixed bottom-5 right-5 z-40 flex h-12 cursor-pointer items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-xl transition-transform hover:scale-105"
      >
        <MapIcon className="size-4" />
        Map
      </button>
    );
  }

  const full = mode === "full";
  const isLarge = size.width >= 600;
  const iconButton =
    "flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-muted";

  return (
    <section
      aria-label="Map of the places"
      className={
        full
          ? "fixed inset-0 z-50 flex flex-col bg-card"
          : "fixed bottom-5 right-5 z-40 flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      }
      style={
        full
          ? undefined
          : {
              width: `min(${size.width}px, calc(100vw - 2.5rem))`,
              height: `min(${size.height}px, calc(100dvh - 7rem))`,
            }
      }
    >
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-border pl-4 pr-2">
        <p className="truncate text-sm font-semibold">
          Map{" "}
          <span className="font-normal text-muted-foreground">· {label}</span>
        </p>
        <div className="flex items-center">
          {!full && (
            <button
              type="button"
              aria-label={
                isLarge ? "Make the map smaller" : "Make the map bigger"
              }
              className={iconButton}
              onClick={() => {
                const next = isLarge ? SMALL : LARGE;
                setSize(next);
                remember({ size: next });
              }}
            >
              {isLarge ? (
                <Minimize2 className="size-4" />
              ) : (
                <Maximize2 className="size-4" />
              )}
            </button>
          )}
          <button
            type="button"
            aria-label={full ? "Leave full screen" : "Full screen"}
            className={iconButton}
            onClick={() => change(full ? "open" : "full")}
          >
            {full ? <X className="size-4" /> : <Scan className="size-4" />}
          </button>
          {!full && (
            <button
              type="button"
              aria-label="Hide the map"
              className={iconButton}
              onClick={() => change("closed")}
            >
              <Minus className="size-4" />
            </button>
          )}
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        <ResultsMap
          places={places}
          activeId={hoveredId ?? selectedId}
          onSelect={setSelectedId}
          destination={destination}
        />

        {selected && (
          <div className="absolute inset-x-2 bottom-2 z-[1000] sm:inset-x-auto sm:left-2 sm:w-72">
            <div className="relative flex rounded-2xl bg-card p-2 shadow-xl ring-1 ring-border">
              <Link
                href={`/listings/${selected.id}`}
                className="flex min-w-0 flex-1 items-center gap-3"
              >
                <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-muted">
                  {selected.cover?.mediaType === "image" && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={selected.cover.url}
                      alt=""
                      className="size-full object-cover"
                    />
                  )}
                </div>
                <div className="min-w-0 pr-6 text-sm leading-snug">
                  <p className="truncate font-semibold capitalize">
                    {selected.propertyType} in {selected.area}
                  </p>
                  <p>
                    <span className="font-bold">
                      {formatPrice(selected.rentPrice)}
                    </span>
                    <span className="text-muted-foreground"> month</span>
                  </p>
                </div>
              </Link>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setSelectedId(null)}
                className="absolute right-1.5 top-1.5 flex size-6 cursor-pointer items-center justify-center rounded-full hover:bg-muted"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* The resize handle, top-left. touch-none stops the page scrolling while dragging. */}
        {!full && (
          <div
            role="separator"
            aria-label="Drag to resize the map"
            onPointerDown={startResize}
            onPointerMove={moveResize}
            onPointerUp={endResize}
            onPointerCancel={endResize}
            className="absolute left-0 top-0 z-[1000] flex size-9 cursor-nwse-resize touch-none items-center justify-center rounded-br-xl bg-card/90 text-muted-foreground shadow-sm"
          >
            <GripHorizontal className="size-4 -rotate-45" />
          </div>
        )}
      </div>
    </section>
  );
}
