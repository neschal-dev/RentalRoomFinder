"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

// The small messages that pop up in the corner ("Listing hidden"), from the sonner library.
// Colours come from our tokens, so they follow light and dark mode.
export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="system"
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      {...props}
    />
  );
}
