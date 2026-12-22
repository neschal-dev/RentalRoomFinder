"use client";

import { useAdminGet } from "@/components/admin/use-admin";
import { EmptyRow, TableFrame } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ACTION_LABELS, type ActivityRow } from "@/lib/admin";
import { shortTime } from "@/lib/chat";
import { Loading } from "@/components/ui/spinner";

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
      {!data && !error && <Loading />}
      {data?.length === 0 && <EmptyRow>Nothing yet.</EmptyRow>}
      {data && data.length > 0 && (
        <TableFrame>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>What happened</TableHead>
                <TableHead>By</TableHead>
                <TableHead>Reason given</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="tabular text-muted-foreground">
                    {shortTime(a.createdAt)}
                  </TableCell>
                  <TableCell className="font-medium">
                    {ACTION_LABELS[a.action] ?? a.action}
                  </TableCell>
                  <TableCell>{a.admin}</TableCell>
                  <TableCell className="w-full min-w-48 whitespace-normal text-muted-foreground">
                    {a.reason ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableFrame>
      )}
    </>
  );
}
