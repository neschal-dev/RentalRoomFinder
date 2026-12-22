"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

// The page area for the person's own pages. Phones get a top bar with the menu button; wide
// screens need none, because that button sits in the sidebar. An open conversation fills the
// whole area, like Messenger.
export function AccountFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const fullBleed = /^\/account\/messages\/[^/]+/.test(pathname);

  return (
    <div className={cn("flex flex-1 flex-col", fullBleed && "h-dvh")}>
      {!fullBleed && (
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur md:hidden">
          <SidebarTrigger className="size-9" />
          <Logo href="/" />
        </header>
      )}
      <main
        className={
          fullBleed
            ? "flex min-h-0 flex-1 flex-col"
            : "mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-8"
        }
      >
        {children}
      </main>
    </div>
  );
}
