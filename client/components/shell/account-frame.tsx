"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

// The page area for the person's own pages: a slim top bar with the sidebar button, then
// the content. An open conversation fills the whole area, like Messenger.
export function AccountFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const fullBleed = /^\/account\/messages\/[^/]+/.test(pathname);

  return (
    <div className={cn("flex flex-1 flex-col", fullBleed && "h-dvh")}>
      <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur md:h-12">
        <SidebarTrigger className="size-9" />
        <Logo href="/" className="md:hidden" />
      </header>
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
