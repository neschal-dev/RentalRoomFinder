"use client";

import { useState } from "react";
import { LocationPicker } from "@/components/map/location-picker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  const [spot, setSpot] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  const centre = spot ?? start ?? CITY_CENTERS.Kathmandu;

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="w-[min(40rem,calc(100%-2rem))] max-w-none gap-0 rounded-3xl p-5 sm:max-w-none">
        {open && (
          <>
            <DialogHeader className="mb-4 pr-8">
              <DialogTitle className="text-lg font-bold">
                Pick the place you need to get to
              </DialogTitle>
              <DialogDescription>
                Click the map, or drag the pin. We list the rooms quickest to
                reach from there.
              </DialogDescription>
            </DialogHeader>
            <LocationPicker
              latitude={centre.latitude}
              longitude={centre.longitude}
              onChange={(latitude, longitude) =>
                setSpot({ latitude, longitude })
              }
            />
            <DialogFooter className="mt-4 flex-row justify-end gap-3">
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button onClick={() => spot && onPick(spot)} disabled={!spot}>
                Use this spot
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
