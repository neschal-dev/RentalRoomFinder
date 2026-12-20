"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Ban, RotateCcw } from "lucide-react";
import { ReasonDialog } from "@/components/admin/reason-dialog";
import { runAdmin, useAdminGet } from "@/components/admin/use-admin";
import { Avatar } from "@/components/chat/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChoiceChips } from "@/components/ui/controls";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { PageHeader } from "@/components/ui/page-header";
import type { AdminUser, Paged } from "@/lib/admin";

const DEMO_USERS: Paged<AdminUser> = {
  items: [
    {
      id: "u1",
      name: "Sita Shrestha",
      imageUrl: null,
      role: "user",
      joinedAt: "2026-10-12T00:00:00Z",
      listings: 3,
      banned: false,
      banReason: null,
    },
    {
      id: "u2",
      name: "Ram Karki",
      imageUrl: null,
      role: "user",
      joinedAt: "2026-11-02T00:00:00Z",
      listings: 1,
      banned: true,
      banReason: "Posting fake rooms",
    },
    {
      id: "u3",
      name: "Neschal",
      imageUrl: null,
      role: "admin",
      joinedAt: "2026-09-01T00:00:00Z",
      listings: 0,
      banned: false,
      banReason: null,
    },
  ],
  total: 3,
  page: 1,
  totalPages: 1,
};

function UsersBody() {
  const initial =
    useSearchParams().get("bannedOnly") === "true" ? "banned" : "";
  const [filter, setFilter] = useState(initial);
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<AdminUser | null>(null);
  const query = new URLSearchParams({
    page: String(page),
    ...(filter === "banned" && { bannedOnly: "true" }),
  });
  const { data, error, reload, api } = useAdminGet<Paged<AdminUser>>(
    `/admin/users?${query}`,
    DEMO_USERS,
  );

  return (
    <>
      <PageHeader
        title="Users"
        description="A suspended person cannot post, edit or message, and their live listings are hidden. You can lift it any time."
      />
      <div className="mb-4">
        <ChoiceChips
          label="Show"
          value={filter}
          onChange={(v) => {
            setFilter(v);
            setPage(1);
          }}
          options={[
            { value: "", label: "Everyone" },
            { value: "banned", label: "Suspended" },
          ]}
        />
      </div>
      {error && <p className="text-danger">{error}</p>}
      {!data && !error && <p className="text-muted-foreground">Loading…</p>}
      {data?.items.length === 0 && (
        <p className="py-10 text-center text-muted-foreground">No one here.</p>
      )}
      <div className="rounded-2xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Person</TableHead>
              <TableHead>Listings</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.items.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="whitespace-normal">
                  <div className="flex items-center gap-3">
                    <Avatar
                      name={u.name}
                      imageUrl={u.imageUrl}
                      className="size-10"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold">
                          {u.name}
                        </p>
                        {u.role === "admin" && (
                          <Badge tone="solid">Admin</Badge>
                        )}
                        {u.banned && <Badge tone="danger">Suspended</Badge>}
                      </div>
                      {u.banReason && (
                        <p className="max-w-64 text-xs text-muted-foreground">
                          {u.banReason}
                        </p>
                      )}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="tabular">{u.listings}</TableCell>
                <TableCell className="text-muted-foreground">
                  {new Date(u.joinedAt).toLocaleDateString("en-GB", {
                    month: "short",
                    year: "numeric",
                  })}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end">
                    {u.role !== "admin" &&
                      (u.banned ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            await runAdmin(
                              api,
                              `/admin/users/${u.id}/unban`,
                              {},
                              reload,
                            );
                          }}
                        >
                          <RotateCcw /> Lift suspension
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => setTarget(u)}
                        >
                          <Ban /> Suspend
                        </Button>
                      ))}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {data && (
        <AdminPagination
          page={data.page}
          totalPages={data.totalPages}
          onChange={setPage}
        />
      )}

      <ReasonDialog
        open={target !== null}
        title={`Suspend ${target?.name ?? ""}`}
        hint="They are told this reason when they try to use the site, and their live listings are hidden."
        confirmLabel="Suspend"
        onClose={() => setTarget(null)}
        onConfirm={(reason) =>
          runAdmin(
            api,
            `/admin/users/${target?.id}/ban`,
            { reason },
            reload,
            true,
          )
        }
      />
    </>
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense>
      <UsersBody />
    </Suspense>
  );
}
