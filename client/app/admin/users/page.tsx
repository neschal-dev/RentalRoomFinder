"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Ban, RotateCcw } from "lucide-react";
import { ReasonDialog } from "@/components/admin/reason-dialog";
import { runAdmin, useAdminGet } from "@/components/admin/use-admin";
import { Avatar } from "@/components/chat/avatar";
import { Status, TableFrame, EmptyRow } from "@/components/ui/data-table";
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
import { Loading } from "@/components/ui/spinner";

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
      <div className="mb-3">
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
      {!data && !error && <Loading />}
      {data?.items.length === 0 && <EmptyRow>No one here.</EmptyRow>}
      {data && data.items.length > 0 && (
        <TableFrame>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Person</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Listings</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="w-full">
                    <div className="flex items-center gap-2.5">
                      <Avatar
                        name={u.name}
                        imageUrl={u.imageUrl}
                        className="size-8 text-xs"
                      />
                      <span className="font-medium">{u.name}</span>
                      {u.role === "admin" && (
                        <span className="text-xs text-muted-foreground">
                          Admin
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Status tone={u.banned ? "danger" : "success"}>
                      {u.banned ? "Suspended" : "Active"}
                    </Status>
                    {u.banReason && (
                      <p className="max-w-64 min-w-40 text-xs whitespace-normal text-muted-foreground">
                        {u.banReason}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="tabular text-right">
                    {u.listings}
                  </TableCell>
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
                            variant="ghost"
                            className="text-destructive hover:text-destructive"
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
        </TableFrame>
      )}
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
