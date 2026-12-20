"use client";

import { useAdminGet } from "@/components/admin/use-admin";
import { PageHeader } from "@/components/ui/page-header";
import { ACTION_LABELS, type ActivityRow } from "@/lib/admin";
import { shortTime } from "@/lib/chat";

const DEMO_ACTIVITY: ActivityRow[] = [
  {
    id: "1",
    admin: "Neschal",
    action: "hide_listing",
    targetType: "listing",
    targetId: "x",
    reason: "Photos are not of this room",
    createdAt: new Date().toISOString(),
  },
  {
    id: "2",
    admin: "Neschal",
    action: "ban_user",
    targetType: "user",
    targetId: "y",
    reason: "Posting fake rooms",
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
];

// Everything the admins did, newest first. Kept so every decision can be explained later.
export default function ActivityPage() {
  const { data, error } = useAdminGet<ActivityRow[]>(
    "/admin/activity",
    DEMO_ACTIVITY,
  );
  return (
    <>
      <PageHeader
        title="Activity log"
        description="Every admin action, with who did it and why."
      />
      {error && <p className="text-danger">{error}</p>}
      {!data && !error && <p className="text-muted-foreground">Loading…</p>}
      {data?.length === 0 && (
        <p className="py-10 text-center text-muted-foreground">Nothing yet.</p>
      )}
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        {data?.map((a) => (
          <li
            key={a.id}
            className="flex items-start justify-between gap-4 px-4 py-3"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold">
                {ACTION_LABELS[a.action] ?? a.action}
              </p>
              <p className="text-xs text-muted-foreground">
                by {a.admin}
                {a.reason && ` · ${a.reason}`}
              </p>
            </div>
            <span className="shrink-0 text-xs text-muted-foreground">
              {shortTime(a.createdAt)}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
