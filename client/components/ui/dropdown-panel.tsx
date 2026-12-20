"use client";

import { useState, type ReactElement, type ReactNode } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

// A small panel that opens under a button, built on shadcn's Popover. It closes when you click
// outside it or press Escape. `children` gets a `close` function for "Done" style buttons.
//   <Popover trigger={({ open }) => <button>...</button>}>
//     {(close) => <p onClick={close}>Panel content</p>}
//   </Popover>
export function DropdownPanel({
  trigger,
  children,
  align = "left",
  className,
}: {
  trigger: (state: { open: boolean; toggle: () => void }) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: "left" | "right";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      {/* The Popover opens itself when its trigger is clicked, so "toggle" has nothing to do. */}
      <PopoverTrigger
        render={trigger({ open, toggle: () => {} }) as ReactElement}
      />
      <PopoverContent
        align={align === "left" ? "start" : "end"}
        sideOffset={8}
        className={cn(
          "w-[min(20rem,calc(100vw-2rem))] gap-0 rounded-2xl p-4",
          className,
        )}
      >
        {children(() => setOpen(false))}
      </PopoverContent>
    </Popover>
  );
}
