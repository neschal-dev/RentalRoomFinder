"use client";

import { MapPin, X } from "lucide-react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { LocationPicker } from "@/components/map/location-picker";
import {
  DESTINATION_PRESETS,
  destinationName,
  type Destination,
} from "@/lib/destinations";
import { CITY_CENTERS } from "@/lib/listings";

// The "Travel to" part of the search bar. It shows the chosen place, and opens a pop-up where
// the tenant picks a preset place or clicks the map. It lives INSIDE the search form: the two
// hidden fields below are sent with the form, and choosing a place submits the search at once.
export function DestinationPicker({
  latitude,
  longitude,
}: {
  // the destination already in the URL, if any
  latitude?: number;
  longitude?: number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  // The destination the form will send.
  const [chosen, setChosen] = useState<Destination | null>(
    latitude !== undefined && longitude !== undefined
      ? { name: destinationName(latitude, longitude), latitude, longitude }
      : null,
  );
  // The place being looked at in the pop-up, not sent until "Use this place" is pressed.
  const [draft, setDraft] = useState<Destination | null>(chosen);

  // Sends the search with the new destination. flushSync makes the hidden fields update first.
  function apply(next: Destination | null) {
    flushSync(() => setChosen(next));
    dialog.current?.close();
    dialog.current?.closest("form")?.requestSubmit();
  }

  const start = draft ?? {
    latitude: CITY_CENTERS.Kathmandu.latitude,
    longitude: CITY_CENTERS.Kathmandu.longitude,
  };

  return (
    <>
      {chosen && (
        <>
          <input
            type="hidden"
            name="destLat"
            value={chosen.latitude.toFixed(5)}
          />
          <input
            type="hidden"
            name="destLng"
            value={chosen.longitude.toFixed(5)}
          />
        </>
      )}

      <button
        type="button"
        onClick={() => {
          setDraft(chosen);
          setOpen(true);
          dialog.current?.showModal();
        }}
        className="flex min-w-0 flex-1 cursor-pointer flex-col justify-center px-5 py-2.5 text-left"
      >
        <span className="text-xs font-semibold">Travel to</span>
        <span
          className={
            "truncate text-sm " +
            (chosen ? "text-foreground" : "text-muted-foreground")
          }
        >
          {chosen ? chosen.name : "Add a destination"}
        </span>
      </button>

      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="m-auto w-[min(36rem,calc(100%-2rem))] rounded-2xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/50"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="font-display text-lg font-semibold">
            Where do you need to get to?
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
            className="flex size-9 cursor-pointer items-center justify-center rounded-full hover:bg-muted"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-5">
          <p className="text-sm text-muted-foreground">
            We list the places that are quickest to reach by road from there.
          </p>

          <div className="flex flex-wrap gap-2">
            {DESTINATION_PRESETS.map((place) => {
              const selected =
                draft?.latitude === place.latitude &&
                draft?.longitude === place.longitude;
              return (
                <button
                  key={place.name}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setDraft(place)}
                  className={
                    "cursor-pointer rounded-full border px-3 py-1.5 text-sm transition-colors " +
                    (selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border hover:bg-muted")
                  }
                >
                  {place.name}
                </button>
              );
            })}
          </div>

          <div>
            <p className="mb-2 text-sm font-medium">Or click the map</p>
            {/* The map is built only while the pop-up is open, so it has a size to draw in. */}
            {open && (
              <LocationPicker
                latitude={start.latitude}
                longitude={start.longitude}
                onChange={(lat, lng) =>
                  setDraft({
                    name: destinationName(lat, lng),
                    latitude: lat,
                    longitude: lng,
                  })
                }
              />
            )}
            <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="size-4" aria-hidden="true" />
              {draft ? draft.name : "No place chosen yet"}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-border px-5 py-4">
          {chosen ? (
            <button
              type="button"
              onClick={() => apply(null)}
              className="cursor-pointer text-sm font-semibold underline underline-offset-4"
            >
              Remove destination
            </button>
          ) : (
            <span />
          )}
          <Button
            type="button"
            size="lg"
            disabled={!draft}
            onClick={() => draft && apply(draft)}
          >
            Use this place
          </Button>
        </div>
      </dialog>
    </>
  );
}
