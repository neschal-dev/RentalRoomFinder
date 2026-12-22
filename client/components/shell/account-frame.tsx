"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { SidebarTrigger } from "@/components/ui/sidebar";

// The page area for the person's own pages. Pages use the whole width next to the sidebar.
// Phones get a top bar with the menu button; wide screens need none, because that button
// sits in the sidebar. Messages fills the screen and brings its own bars, like Messenger.
export function AccountFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (pathname.startsWith("/account/messages")) {
    return <main className="flex h-dvh min-h-0 flex-col">{children}</main>;
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur md:hidden">
        <SidebarTrigger className="size-9" />
        <Logo href="/" />
      </header>
      <main className="w-full flex-1 px-4 py-4 sm:px-5">{children}</main>
    </div>
  );
}
