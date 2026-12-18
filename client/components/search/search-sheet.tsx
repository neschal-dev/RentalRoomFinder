"use client";

import { BedDouble, Building2, Home, MapPin, Search, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SearchSection } from "@/components/search/search-provider";
import { LocationPicker } from "@/components/map/location-picker";
import { Button } from "@/components/ui/button";
import { ChoiceChips, MoneyInput, Stepper, Switch } from "@/components/ui/controls";
import { Input } from "@/components/ui/field";
import { DESTINATION_PRESETS, destinationName } from "@/lib/destinations";
import {
  CITIES,
  CITY_CENTERS,
  FURNISHINGS,
  FURNISHING_LABELS,
  PARKINGS,
  PARKING_LABELS,
  PROPERTY_TYPES,
  capitalize,
} from "@/lib/listings";
import {
  EMPTY_SEARCH,
  stateFromParams,
  toQuery,
  type SearchState,
} from "@/lib/search-state";

const TYPE_ICONS = { room: <BedDouble />, flat: <Building2 />, house: <Home /> };
const RENT_SHORTCUTS = ["5000", "10000", "15000", "25000", "40000"];

// The search pop-up: everything a tenant can set, in clear sections, then one button.
// On phones it fills the screen; on a laptop it is a card in the middle.
export function SearchSheet({
  open,
  section,
  onClose,
}: {
  open: boolean;
  section: SearchSection;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  // Open and close the native <dialog> when `open` changes.
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
      className="m-0 h-dvh max-h-none w-full max-w-none border-0 bg-card p-0 text-foreground backdrop:bg-black/50 sm:m-auto sm:h-auto sm:max-h-[min(46rem,calc(100dvh-2rem))] sm:max-w-2xl sm:rounded-3xl sm:border sm:border-border sm:shadow-2xl"
    >
      {/* The body is built only while open, so it always starts from the current address. */}
      {open && <SheetBody section={section} onClose={onClose} />}
    </dialog>
  );
}

function Block({
  id,
  title,
  hint,
  children,
}: {
  id?: string; // lets the page open the pop-up already scrolled to this part
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section id={id && `search-${id}`} className="scroll-mt-0 border-b border-border px-6 py-6 last:border-0">
      <h3 className="text-base font-bold">{title}</h3>
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function SheetBody({
  section,
  onClose,
}: {
  section: SearchSection;
  onClose: () => void;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [s, setS] = useState<SearchState>(() => stateFromParams((k) => params.get(k)));
  const [showMap, setShowMap] = useState(false);
  const set = <K extends keyof SearchState>(key: K, value: SearchState[K]) =>
    setS((old) => ({ ...old, [key]: value }));

  // Opened from a part of the search bar: jump straight to that part.
  useEffect(() => {
    if (section !== "top") document.getElementById(`search-${section}`)?.scrollIntoView();
  }, [section]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    router.push(`/listings?${toQuery(s)}`);
    onClose();
  }

  const mapStart = s.destination ?? CITY_CENTERS.Kathmandu;
  const destinationLabel = s.destination
    ? destinationName(s.destination.latitude, s.destination.longitude)
    : null;

  return (
    <form onSubmit={submit} className="flex h-dvh flex-col sm:h-auto sm:max-h-[min(46rem,calc(100dvh-2rem))]">
      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <h2 className="text-lg font-bold">Search</h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="flex size-9 cursor-pointer items-center justify-center rounded-full hover:bg-muted"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        <Block id="where" title="Where">
          <ChoiceChips
            label="City"
            value={s.city}
            onChange={(v) => set("city", v)}
            options={[
              { value: "", label: "Anywhere" },
              ...CITIES.map((c) => ({ value: c, label: c })),
            ]}
          />
        </Block>

        <Block id="type" title="Type of place">
          <ChoiceChips
            label="Type of place"
            value={s.propertyType}
            onChange={(v) => set("propertyType", v)}
            options={[
              { value: "", label: "Any" },
              ...PROPERTY_TYPES.map((t) => ({
                value: t,
                label: capitalize(t),
                icon: TYPE_ICONS[t],
              })),
            ]}
          />
        </Block>

        <Block id="rent" title="Rent a month">
          <div className="grid grid-cols-2 gap-3">
            <MoneyInput
              label="Lowest rent"
              value={s.minPrice}
              onChange={(v) => set("minPrice", v)}
              placeholder="Lowest"
            />
            <MoneyInput
              label="Highest rent"
              value={s.maxPrice}
              onChange={(v) => set("maxPrice", v)}
              placeholder="Highest"
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {RENT_SHORTCUTS.map((amount) => (
              <button
                key={amount}
                type="button"
                onClick={() => set("maxPrice", amount)}
                className="h-9 cursor-pointer rounded-full border border-border px-3 text-sm font-medium tabular hover:border-foreground/40"
              >
                Up to {Number(amount).toLocaleString("en-IN")}
              </button>
            ))}
          </div>
        </Block>

        <Block
          id="travel"
          title="Travel time"
          hint="Pick a place you need to get to, such as your college or office. We list the quickest places to reach by road first."
        >
          <ChoiceChips
            label="Destination"
            value={
              s.destination &&
              DESTINATION_PRESETS.find(
                (p) =>
                  p.latitude === s.destination!.latitude &&
                  p.longitude === s.destination!.longitude,
              )?.name || ""
            }
            onChange={(name) => {
              const place = DESTINATION_PRESETS.find((p) => p.name === name);
              set(
                "destination",
                place ? { latitude: place.latitude, longitude: place.longitude } : null,
              );
            }}
            options={[
              { value: "", label: "No destination" },
              ...DESTINATION_PRESETS.map((p) => ({ value: p.name, label: p.name })),
            ]}
          />
          <button
            type="button"
            onClick={() => setShowMap((v) => !v)}
            className="mt-4 inline-flex cursor-pointer items-center gap-2 text-sm font-semibold underline underline-offset-4"
          >
            <MapPin className="size-4" />
            {showMap ? "Hide the map" : "Pick a spot on the map"}
          </button>
          {showMap && (
            <div className="mt-3">
              <LocationPicker
                latitude={mapStart.latitude}
                longitude={mapStart.longitude}
                onChange={(latitude, longitude) =>
                  set("destination", { latitude, longitude })
                }
              />
            </div>
          )}
          {destinationLabel && (
            <p className="mt-3 flex items-center gap-1.5 text-sm font-medium">
              <MapPin className="size-4" aria-hidden="true" />
              {destinationLabel}
            </p>
          )}
        </Block>

        <Block id="filters" title="Area">
          <Input
            value={s.area}
            onChange={(e) => set("area", e.target.value)}
            placeholder="For example, Baneshwor"
            aria-label="Area"
          />
        </Block>

        <Block title="Bedrooms, at least">
          <Stepper label="bedrooms" value={s.bedrooms} onChange={(v) => set("bedrooms", v)} />
        </Block>

        <Block title="Furnishing">
          <ChoiceChips
            label="Furnishing"
            value={s.furnishing}
            onChange={(v) => set("furnishing", v)}
            options={[
              { value: "", label: "Any" },
              ...FURNISHINGS.map((f) => ({ value: f, label: FURNISHING_LABELS[f] })),
            ]}
          />
        </Block>

        <Block title="Parking">
          <ChoiceChips
            label="Parking"
            value={s.parking}
            onChange={(v) => set("parking", v)}
            options={[
              { value: "", label: "Any" },
              ...PARKINGS.map((p) => ({ value: p, label: PARKING_LABELS[p] })),
            ]}
          />
        </Block>

        <Block title="House rules">
          <Switch label="Pets allowed" checked={s.pets} onChange={(v) => set("pets", v)} />
        </Block>

        <Block title="Sort by">
          {s.destination ? (
            <p className="text-sm text-muted-foreground">
              Sorted by travel time to your destination.
            </p>
          ) : (
            <ChoiceChips
              label="Sort by"
              value={s.sort}
              onChange={(v) => set("sort", v)}
              options={[
                { value: "newest", label: "Newest" },
                { value: "price_asc", label: "Rent, low to high" },
                { value: "price_desc", label: "Rent, high to low" },
              ]}
            />
          )}
        </Block>
      </div>

      <div className="flex items-center justify-between border-t border-border px-6 py-4">
        <button
          type="button"
          onClick={() => setS(EMPTY_SEARCH)}
          className="cursor-pointer text-sm font-semibold underline underline-offset-4"
        >
          Clear all
        </button>
        <Button type="submit" size="lg">
          <Search />
          Search
        </Button>
      </div>
    </form>
  );
}
