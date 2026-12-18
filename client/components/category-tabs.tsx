"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { BedDouble, Building2, House, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";

// The tabs in the header. A tab is lit when the page shows that kind of place.
const TABS = [
  { label: "All", href: "/", type: null, icon: LayoutGrid },
  {
    label: "Rooms",
    href: "/listings?propertyType=room",
    type: "room",
    icon: BedDouble,
  },
  {
    label: "Flats",
    href: "/listings?propertyType=flat",
    type: "flat",
    icon: Building2,
  },
  {
    label: "Houses",
    href: "/listings?propertyType=house",
    type: "house",
    icon: House,
  },
];

export function CategoryTabs({ className }: { className?: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const type = params.get("propertyType");

  // On the results page a tab keeps the other filters (city, rent...) and only changes the type.
  function hrefFor(tabType: string | null, fallback: string) {
    if (pathname !== "/listings") return fallback;
    const next = new URLSearchParams(params);
    next.delete("page");
    if (tabType) next.set("propertyType", tabType);
    else next.delete("propertyType");
    return `/listings?${next}`;
  }

  return (
    <nav
      aria-label="Kinds of places"
      className={cn(
        "flex h-full items-stretch justify-center gap-6 sm:gap-9",
        className,
      )}
    >
      {TABS.map(({ label, href, type: tabType, icon: Icon }) => {
        const active =
          tabType === null
            ? pathname === "/" || (pathname === "/listings" && !type)
            : pathname === "/listings" && type === tabType;
        return (
          <Link
            key={label}
            href={hrefFor(tabType, href)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 flex-col items-center justify-center gap-1.5 border-b-2 px-1 text-xs font-semibold transition-colors",
              active
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
            )}
          >
            <Icon className="size-6" strokeWidth={1.5} aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
