"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useAdminGet } from "@/components/admin/use-admin";
import { PageHeader } from "@/components/ui/page-header";
import {
  ACTION_LABELS,
  type ActivityRow,
  type Overview,
  type ReportRow,
} from "@/lib/admin";
import { shortTime } from "@/lib/chat";
import { cn } from "@/lib/utils";
import { Loading } from "@/components/ui/spinner";

const DEMO_OVERVIEW: Overview = {
  users: 128,
  bannedUsers: 2,
  activeListings: 96,
  hiddenListings: 5,
  removedListings: 2,
  reportedListings: 3,
};

const DEMO_RECENT_REPORTS = [
  { listing: { id: "d1", title: "Luxury room, Thamel" }, count: 3 },
] as ReportRow[];
const DEMO_RECENT_ACTIVITY = [
  {
    id: "1",
    action: "hide_listing",
    targetName: "Luxury room, Thamel",
    createdAt: new Date(0).toISOString(),
  },
] as ActivityRow[];

// The first admin page answers two questions: is something waiting for me, and what was done
// lately. The numbers sit in one thin strip above the two lists.
export default function AdminOverviewPage() {
  const { data, error } = useAdminGet<Overview>(
    "/admin/overview",
    DEMO_OVERVIEW,
  );
  const reports = useAdminGet<ReportRow[]>(
    "/admin/reports",
    DEMO_RECENT_REPORTS,
  );
  const activity = useAdminGet<ActivityRow[]>(
    "/admin/activity",
    DEMO_RECENT_ACTIVITY,
  );

  const numbers = data && [
    {
      label: "Need your review",
      value: data.reportedListings,
      href: "/admin/reports",
      alert: data.reportedListings > 0,
    },
    {
      label: "Live listings",
      value: data.activeListings,
      href: "/admin/listings?status=active",
    },
    {
      label: "Hidden listings",
      value: data.hiddenListings,
      href: "/admin/listings?status=hidden",
    },
    {
      label: "Removed listings",
      value: data.removedListings,
      href: "/admin/listings?status=removed",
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
        title="Overview"
        description="Keep the listings and the people on FindMeAPlace trustworthy."
      />
      {error && <p className="text-danger">{error}</p>}
      {!data && !error && <Loading />}
      {numbers && (
        // The 1px gap over a border-coloured background draws the dividing lines.
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border bg-border md:grid-cols-6">
          {numbers.map((n) => (
            <Link
              key={n.label}
              href={n.href}
              className="bg-background px-4 py-3 hover:bg-muted"
            >
              <p className="text-xs text-muted-foreground">{n.label}</p>
              <p
                className={cn(
                  "tabular text-2xl font-semibold",
                  n.alert && "text-danger",
                )}
              >
                {n.value}
              </p>
            </Link>
          ))}
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Waiting for review" href="/admin/reports">
          {reports.data?.length === 0 && <Quiet>Nothing to review.</Quiet>}
          {reports.data?.slice(0, 6).map((r) => (
            <Line
              key={r.listing.id}
              main={r.listing.title}
              side={`${r.count} ${r.count === 1 ? "report" : "reports"}`}
            />
          ))}
        </Panel>
        <Panel title="Recent activity" href="/admin/activity">
          {activity.data?.length === 0 && <Quiet>Nothing yet.</Quiet>}
          {activity.data?.slice(0, 6).map((a) => (
            <Line
              key={a.id}
              main={`${ACTION_LABELS[a.action] ?? a.action}: ${a.targetName}`}
              side={shortTime(a.createdAt)}
            />
          ))}
        </Panel>
      </div>
    </>
  );
}

function Panel({
  title,
  href,
  children,
}: {
  title: string;
  href: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-md border">
      <header className="flex items-center justify-between border-b bg-muted/50 px-3 py-2">
        <h2 className="text-sm font-medium">{title}</h2>
        <Link
          href={href}
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          View all
        </Link>
      </header>
      <ul className="divide-y">{children}</ul>
    </section>
  );
}

function Line({ main, side }: { main: string; side: string }) {
  return (
    <li className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
      <span className="truncate">{main}</span>
      <span className="shrink-0 text-xs text-muted-foreground">{side}</span>
    </li>
  );
}

function Quiet({ children }: { children: ReactNode }) {
  return (
    <li className="px-3 py-6 text-sm text-muted-foreground">{children}</li>
  );
}
