"use client";

import {
  Building2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Navigation,
  Search,
  X,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { MapPickDialog } from "@/components/search/map-pick-dialog";
import { MoneyInput } from "@/components/ui/controls";
import { Popover } from "@/components/ui/dropdown-panel";
import { KIND_HINT, POPULAR, suggest, type Place } from "@/lib/places";
import { useLivePlaces } from "@/lib/use-live-places";
import { mergePlaces } from "@/lib/use-live-places";
import { stateFromParams, toQuery, type SearchState } from "@/lib/search-state";
import { cn } from "@/lib/utils";

const RENT_SHORTCUTS = ["5000", "10000", "15000", "25000", "40000"];

const KIND_ICON = {
  place: <Navigation className="size-4" />,
  area: <MapPin className="size-4" />,
  city: <Building2 className="size-4" />,
};

// One row in the suggestion list. Rows are either a place, or one of two actions.
type Row =
  { type: "place"; place: Place } | { type: "locate" } | { type: "map" };

// The search box. One field where the tenant types a college, an office or an area, and
// suggestions appear as they type. Under the box are two quick actions: use my location,
// and pick on the map. Next to it is the budget. Choosing anything opens /listings at once.
// "hero" is the big one on the front page; "bar" is the smaller one above the results.
export function PlaceSearch({ variant }: { variant: "hero" | "bar" }) {
  const router = useRouter();
  const params = useSearchParams();
  const current = stateFromParams((k) => params.get(k));

  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [notice, setNotice] = useState("");
  const [mapOpen, setMapOpen] = useState(false);
  // The budget is chosen before a place on the front page, so it is kept here until then.
  const [maxPrice, setMaxPrice] = useState(current.maxPrice);
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();

  // Close the list when something outside the box is pressed.
  useEffect(() => {
    function onPointerDown(e: PointerEvent) {
      if (box.current && !box.current.contains(e.target as Node))
        setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  // What the list shows: matching places, then the two actions. Empty text shows popular places.
  // Our own list answers at once; real places from the map data are added when they arrive.
  const live = useLivePlaces(text);
  const local = text.trim() ? suggest(text) : POPULAR;
  const matches = text.trim() ? mergePlaces(local, live) : local;
  const rows: Row[] = [
    ...matches.map((place): Row => ({ type: "place", place })),
    { type: "locate" },
    { type: "map" },
  ];

  function go(next: SearchState) {
    setOpen(false);
    setText("");
    setNotice("");
    router.push(`/listings?${toQuery({ ...next, maxPrice })}`);
  }

  function choose(place: Place) {
    // Choosing a new place replaces the old one. Other filters (type, rent...) stay.
    if (place.kind === "place") {
      go({
        ...current,
        city: "",
        area: "",
        destination: {
          latitude: place.latitude!,
          longitude: place.longitude!,
          name: place.name,
        },
      });
    } else if (place.kind === "area") {
      go({
        ...current,
        city: "",
        area: place.name,
        destination: null,
        maxMinutes: 0,
      });
    } else {
      go({
        ...current,
        city: place.name,
        area: "",
        destination: null,
        maxMinutes: 0,
      });
    }
  }

  function locateMe() {
    if (!navigator.geolocation) {
      setNotice(
        "This browser cannot share your location. Pick on the map instead.",
      );
      return;
    }
    setNotice("Finding you…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // Rounded to about 100 m, because the spot ends up in the page address.
        const round = (n: number) => Math.round(n * 1000) / 1000;
        go({
          ...current,
          city: "",
          area: "",
          destination: {
            latitude: round(pos.coords.latitude),
            longitude: round(pos.coords.longitude),
            name: "Your location",
          },
        });
      },
      () =>
        setNotice(
          "We could not get your location. Allow it in your browser, or pick on the map.",
        ),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function runRow(row: Row) {
    if (row.type === "place") choose(row.place);
    else if (row.type === "locate") locateMe();
    else {
      setOpen(false);
      setMapOpen(true);
    }
  }

  // Enter with text and no highlighted place searches the text as an area name.
  function submit() {
    const row = rows[highlight];
    if (text.trim() && row?.type === "place") return choose(row.place);
    if (text.trim()) {
      return go({
        ...current,
        area: text.trim(),
        destination: null,
        maxMinutes: 0,
      });
    }
    go(current);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setHighlight((h) => (h + 1) % rows.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => (h - 1 + rows.length) % rows.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (open && !text.trim() && highlight !== 0) runRow(rows[highlight]!);
      else submit();
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  // The chips inside the field show what the search is now. The × removes that part.
  const chips: { label: string; remove: () => void }[] = [];
  if (current.destination)
    chips.push({
      label: `Near ${current.destination.name ?? "your pinned spot"}`,
      remove: () => go({ ...current, destination: null, maxMinutes: 0 }),
    });
  if (current.area)
    chips.push({
      label: current.area,
      remove: () => go({ ...current, area: "" }),
    });
  if (current.city)
    chips.push({
      label: current.city,
      remove: () => go({ ...current, city: "" }),
    });

  const hero = variant === "hero";

  return (
    <div ref={box} className="relative">
      <div
        className={cn(
          "flex border border-border bg-card shadow-sm focus-within:border-foreground focus-within:shadow-md",
          hero
            ? "flex-col gap-1 rounded-3xl p-2 shadow-lg sm:h-[4.5rem] sm:flex-row sm:items-center sm:rounded-full sm:pl-6 sm:pr-2.5"
            : "h-12 items-center rounded-full pl-4 pr-1.5",
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Search
            className={cn(
              "shrink-0 text-muted-foreground",
              hero ? "ml-3 size-5 sm:ml-0" : "size-4",
            )}
            aria-hidden="true"
          />
          {chips.map((chip) => (
            <span
              key={chip.label}
              className="flex max-w-[60%] shrink-0 items-center gap-1 rounded-full bg-muted py-1 pl-3 pr-1 text-sm font-semibold"
            >
              <span className="truncate">{chip.label}</span>
              <button
                type="button"
                aria-label={`Remove ${chip.label}`}
                onClick={chip.remove}
                className="flex size-5 cursor-pointer items-center justify-center rounded-full hover:bg-border"
              >
                <X className="size-3.5" />
              </button>
            </span>
          ))}
          <input
            data-bare
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-activedescendant={open ? `${listId}-${highlight}` : undefined}
            aria-label="Search a college, office or area"
            autoComplete="off"
            value={text}
            placeholder={
              chips.length > 0
                ? "Change place"
                : hero
                  ? "Near where? College, office or area"
                  : "Search a college, office or area"
            }
            onChange={(e) => {
              setText(e.target.value);
              setHighlight(0);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            className={cn(
              "min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground focus-visible:outline-none",
              hero
                ? "h-12 text-base font-medium sm:h-full"
                : "h-full text-sm font-medium",
            )}
          />
        </div>

        <div
          className={cn("flex items-center", hero ? "gap-2 sm:gap-3" : "gap-1")}
        >
          <span className="hidden h-7 w-px bg-border sm:block" />
          {/* On a phone the small bar has no room for the budget; it is in Filters instead. */}
          <div className={cn(!hero && "hidden sm:block")}>
            <Popover
              align="right"
              trigger={({ open: isOpen, toggle }) => (
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={toggle}
                  className={cn(
                    "cursor-pointer whitespace-nowrap rounded-full px-3 text-left font-semibold transition-colors hover:bg-muted",
                    hero ? "h-12 flex-1 text-sm sm:flex-none" : "h-9 text-sm",
                    isOpen && "bg-muted",
                  )}
                >
                  {maxPrice
                    ? `Up to Rs ${Number(maxPrice).toLocaleString("en-IN")}`
                    : "Any budget"}
                </button>
              )}
            >
              {(close) => (
                <div className="space-y-3">
                  <p className="text-sm font-bold">Highest rent a month</p>
                  <MoneyInput
                    label="Highest rent a month"
                    value={maxPrice}
                    onChange={setMaxPrice}
                    placeholder="Any amount"
                    autoFocus
                  />
                  <div className="flex flex-wrap gap-2">
                    {RENT_SHORTCUTS.map((amount) => (
                      <button
                        key={amount}
                        type="button"
                        onClick={() => {
                          setMaxPrice(amount);
                          close();
                        }}
                        className="h-9 cursor-pointer rounded-full border border-border px-3 text-sm font-medium tabular hover:border-foreground/40"
                      >
                        {Number(amount).toLocaleString("en-IN")}
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-between text-sm font-semibold">
                    <button
                      type="button"
                      onClick={() => setMaxPrice("")}
                      className="cursor-pointer underline underline-offset-4"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      onClick={close}
                      className="cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </Popover>
          </div>
          <button
            type="button"
            onClick={submit}
            aria-label="Search"
            className={cn(
              "flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/85",
              hero ? "h-12 px-5 sm:size-[3.25rem] sm:px-0" : "size-9",
            )}
          >
            <Search className="size-4 sm:size-5" />
            {hero && <span className="font-semibold sm:hidden">Search</span>}
          </button>
        </div>
      </div>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Suggestions"
          className="absolute inset-x-0 top-full z-30 mt-2 max-h-96 overflow-y-auto rounded-2xl border border-border bg-card p-2 shadow-xl"
        >
          {!text.trim() && (
            <li
              role="presentation"
              className="px-3 pb-1 pt-2 text-xs font-semibold text-muted-foreground"
            >
              Popular places
            </li>
          )}
          {rows.map((row, i) => {
            const label =
              row.type === "place"
                ? row.place.name
                : row.type === "locate"
                  ? "Use my current location"
                  : "Pick on the map";
            const hint =
              row.type === "place"
                ? (row.place.detail ?? KIND_HINT[row.place.kind])
                : row.type === "locate"
                  ? "Rooms quickest to reach from where you are"
                  : "Click the exact spot you need to get to";
            const icon =
              row.type === "place" ? (
                KIND_ICON[row.place.kind]
              ) : row.type === "locate" ? (
                <LocateFixed className="size-4" />
              ) : (
                <MapIcon className="size-4" />
              );
            return (
              <li
                key={`${label}-${i}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === highlight}
                className={cn(
                  // A line above the two actions separates them from the places.
                  row.type === "locate" && "mt-1 border-t border-border pt-1",
                )}
              >
                <button
                  type="button"
                  onMouseEnter={() => setHighlight(i)}
                  onClick={() => runRow(row)}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left",
                    i === highlight && "bg-muted",
                  )}
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                    {icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">
                      {label}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {hint}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
          {notice && (
            <li
              role="status"
              className="px-3 pb-2 pt-1 text-sm text-muted-foreground"
            >
              {notice}
            </li>
          )}
        </ul>
      )}

      <MapPickDialog
        open={mapOpen}
        start={current.destination}
        onClose={() => setMapOpen(false)}
        onPick={(spot) => {
          setMapOpen(false);
          go({
            ...current,
            city: "",
            area: "",
            destination: { ...spot, name: "Pinned spot" },
          });
        }}
      />
    </div>
  );
}
