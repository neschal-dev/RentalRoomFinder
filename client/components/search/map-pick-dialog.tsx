"use client";

import { useEffect, useRef, useState } from "react";
import { LocationPicker } from "@/components/map/location-picker";
import { Button } from "@/components/ui/button";
import { CITY_CENTERS } from "@/lib/listings";

// A pop-up with a map. The tenant clicks the spot they need to get to, then presses
// "Use this spot". Closing it any other way changes nothing.
export function MapPickDialog({
  open,
  start,
  onPick,
  onClose,
}: {
  open: boolean;
  start: { latitude: number; longitude: number } | null;
  onPick: (spot: { latitude: number; longitude: number }) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [spot, setSpot] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  const centre = spot ?? start ?? CITY_CENTERS.Kathmandu;

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
      className="m-auto w-[min(40rem,calc(100%-2rem))] rounded-3xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/50"
    >
      {open && (
        <div className="p-5">
          <h2 className="text-lg font-bold">
            Pick the place you need to get to
          </h2>
          <p className="mb-4 mt-1 text-sm text-muted-foreground">
            Click the map, or drag the pin. We list the rooms quickest to reach
            from there.
          </p>
          <LocationPicker
            latitude={centre.latitude}
            longitude={centre.longitude}
            onChange={(latitude, longitude) => setSpot({ latitude, longitude })}
          />
          <div className="mt-4 flex justify-end gap-3">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={() => spot && onPick(spot)} disabled={!spot}>
              Use this spot
            </Button>
          </div>
        </div>
      )}
    </dialog>
  );
}
