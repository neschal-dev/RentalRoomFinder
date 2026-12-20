"use client";

import Link from "next/link";
import { useAdminGet } from "@/components/admin/use-admin";
import { PageHeader } from "@/components/ui/page-header";
import type { Overview } from "@/lib/admin";
import { cn } from "@/lib/utils";

const DEMO_OVERVIEW: Overview = {
  users: 128,
  bannedUsers: 2,
  activeListings: 96,
  hiddenListings: 5,
  reportedListings: 3,
};

export default function AdminOverviewPage() {
  const { data, error } = useAdminGet<Overview>(
    "/admin/overview",
    DEMO_OVERVIEW,
  );

  const tiles = data && [
    {
      label: "Need your review",
      value: data.reportedListings,
      href: "/admin/reports",
      alert: data.reportedListings > 0,
    },
    {
      label: "Live listings",
      value: data.activeListings,
      href: "/admin/listings",
    },
    {
      label: "Hidden listings",
      value: data.hiddenListings,
      href: "/admin/listings?status=hidden",
    },
    { label: "Users", value: data.users, href: "/admin/users" },
    {
      label: "Suspended users",
      value: data.bannedUsers,
      href: "/admin/users?bannedOnly=true",
    },
  ];

  return (
    <>
      <PageHeader
        title="Admin"
        description="Keep the listings and the people on FindMeAPlace trustworthy."
      />
      {error && <p className="text-danger">{error}</p>}
      {!data && !error && <p className="text-muted-foreground">Loading…</p>}
      {tiles && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tiles.map((t) => (
            <Link
              key={t.label}
              href={t.href}
              className={cn(
                "rounded-2xl border p-5 hover:bg-muted",
                t.alert
                  ? "border-danger/40 bg-danger-soft"
                  : "border-border bg-card",
              )}
            >
              <p className="tabular text-3xl font-bold">{t.value}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t.label}</p>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
