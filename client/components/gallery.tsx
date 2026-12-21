"use client";

import { Grid2x2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Media } from "@/lib/listings";

// The photo grid at the top of a listing: one big photo and up to four small ones.
// "Show all photos" opens every photo in a pop-up.
export function Gallery({ images }: { images: Media[] }) {
  const [showAll, setShowAll] = useState(false);
  const [main, ...rest] = images;
  const small = rest.slice(0, 4);

  if (!main) {
    return (
      <div className="flex aspect-[16/7] items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        No photos yet
      </div>
    );
  }

  const open = () => setShowAll(true);

  return (
    <>
      <div className="relative">
        <div
          className={`grid gap-2 overflow-hidden rounded-2xl sm:h-[26rem] ${small.length > 0 ? "sm:grid-cols-2" : ""}`}
        >
          <button
            type="button"
            onClick={open}
            className="block cursor-zoom-in overflow-hidden"
            aria-label="Open photos"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={main.url}
              alt=""
              className="aspect-[4/3] size-full object-cover transition-opacity hover:opacity-90 sm:aspect-auto"
            />
          </button>
          {small.length > 0 && (
            <div
              className={`hidden min-h-0 gap-2 sm:grid ${small.length >= 3 ? "grid-cols-2 grid-rows-2" : small.length === 2 ? "grid-cols-1 grid-rows-2" : "grid-cols-1"}`}
            >
              {small.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={open}
                  className="cursor-zoom-in overflow-hidden"
                  aria-label="Open photos"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.url}
                    alt=""
                    loading="lazy"
                    className="size-full object-cover transition-opacity hover:opacity-90"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {images.length > 1 && (
          <Button
            type="button"
            variant="secondary"
            onClick={open}
            className="absolute bottom-4 right-4 border border-foreground/80 bg-background shadow-sm"
          >
            <Grid2x2 /> Show all photos
          </Button>
        )}
      </div>

      <Dialog open={showAll} onOpenChange={setShowAll}>
        <DialogContent className="h-[min(90vh,60rem)] w-[min(60rem,calc(100%-1.5rem))] max-w-none gap-0 overflow-y-auto rounded-2xl p-0 sm:max-w-none">
          <DialogHeader className="sticky top-0 z-10 border-b bg-card px-4 py-3 pr-14">
            <DialogTitle className="font-semibold">
              {images.length} photos
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 p-4">
            {showAll &&
              images.map((item) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={item.id}
                  src={item.url}
                  alt=""
                  loading="lazy"
                  className="w-full rounded-xl"
                />
              ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
