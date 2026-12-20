"use client";

import { Search, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  ChoiceChips,
  MoneyInput,
  Stepper,
  Switch,
} from "@/components/ui/controls";
import {
  CITIES,
  FURNISHINGS,
  FURNISHING_LABELS,
  PARKINGS,
  PARKING_LABELS,
} from "@/lib/listings";
import {
  EMPTY_SEARCH,
  stateFromParams,
  toQuery,
  type SearchState,
} from "@/lib/search-state";

const RENT_SHORTCUTS = ["5000", "10000", "15000", "25000", "40000"];

// The Filters pop-up: the details beyond the search box (city, rent, bedrooms and so on).
// On phones it fills the screen; on a laptop it is a card in the middle.
export function SearchSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="top-0 left-0 h-dvh max-h-none w-full max-w-none translate-x-0 translate-y-0 gap-0 rounded-none p-0 sm:top-1/2 sm:left-1/2 sm:h-auto sm:max-h-[min(46rem,calc(100dvh-2rem))] sm:max-w-2xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl"
      >
        {/* The body is built only while open, so it always starts from the current address. */}
        {open && <SheetBody onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function Block({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="border-b border-border px-6 py-6 last:border-0">
      <h3 className="text-base font-bold">{title}</h3>
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function SheetBody({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const [s, setS] = useState<SearchState>(() =>
    stateFromParams((k) => params.get(k)),
  );
  const set = <K extends keyof SearchState>(key: K, value: SearchState[K]) =>
    setS((old) => ({ ...old, [key]: value }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    router.push(`/listings?${toQuery(s)}`);
    onClose();
  }

  return (
    <form
      onSubmit={submit}
      className="flex h-dvh flex-col sm:h-auto sm:max-h-[min(46rem,calc(100dvh-2rem))]"
    >
      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <DialogTitle className="text-lg font-bold">Filters</DialogTitle>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Close"
          className="rounded-full"
          onClick={onClose}
        >
          <X />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto">
        <Block title="City">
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

        <Block title="Rent a month">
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
              <Button
                key={amount}
                type="button"
                variant="outline"
                className="h-9 rounded-full px-3 tabular"
                onClick={() => set("maxPrice", amount)}
              >
                Up to {Number(amount).toLocaleString("en-IN")}
              </Button>
            ))}
          </div>
        </Block>

        <Block title="Bedrooms, at least">
          <Stepper
            label="bedrooms"
            value={s.bedrooms}
            onChange={(v) => set("bedrooms", v)}
          />
        </Block>

        <Block title="Furnishing">
          <ChoiceChips
            label="Furnishing"
            value={s.furnishing}
            onChange={(v) => set("furnishing", v)}
            options={[
              { value: "", label: "Any" },
              ...FURNISHINGS.map((f) => ({
                value: f,
                label: FURNISHING_LABELS[f],
              })),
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
          <Switch
            label="Pets allowed"
            checked={s.pets}
            onChange={(v) => set("pets", v)}
          />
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
        <Button
          type="button"
          variant="link"
          className="h-auto p-0 font-semibold"
          onClick={() => setS(EMPTY_SEARCH)}
        >
          Clear all
        </Button>
        <Button type="submit" size="lg">
          <Search />
          Show places
        </Button>
      </div>
    </form>
  );
}
