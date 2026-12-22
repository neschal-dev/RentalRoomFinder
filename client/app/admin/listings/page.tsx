"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { EyeOff, RotateCcw, Trash2 } from "lucide-react";
import { ReasonDialog } from "@/components/admin/reason-dialog";
import { runAdmin, useAdminGet } from "@/components/admin/use-admin";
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
import type { AdminListing, Paged } from "@/lib/admin";
import { formatPrice, STATUS_LABELS } from "@/lib/listings";
import { cn } from "@/lib/utils";
import { Loading } from "@/components/ui/spinner";

const DEMO_LISTINGS: Paged<AdminListing> = {
  items: [
    {
      id: "a",
      title: "Room for students, Chaukot Road",
      area: "Chaukot Road",
      city: "Banepa",
      propertyType: "room",
      rentPrice: 5000,
      status: "active",
      hiddenReason: null,
      ownerId: "o",
      owner: "Sita Shrestha",
      reports: 0,
    },
    {
      id: "b",
      title: "Luxury room, Thamel",
      area: "Thamel",
      city: "Kathmandu",
      propertyType: "room",
      rentPrice: 3000,
      status: "hidden",
      hiddenReason: "Photos are not of this room",
      ownerId: "o2",
      owner: "Ram Karki",
      reports: 3,
    },
  ],
  total: 2,
  page: 1,
  totalPages: 1,
};

type Pending = { id: string; kind: "hide" | "remove" } | null;

function ListingsBody() {
  const initial = useSearchParams().get("status") ?? "";
  const [status, setStatus] = useState(initial);
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState<Pending>(null);
  const query = new URLSearchParams({
    page: String(page),
    ...(status && { status }),
  });
  const { data, error, reload, api } = useAdminGet<Paged<AdminListing>>(
    `/admin/listings?${query}`,
    DEMO_LISTINGS,
  );

  return (
    <>
      <PageHeader
        title="Listings"
        description="Every listing on the site. Hide or remove anything that does not belong."
      />
      <div className="mb-3">
        <ChoiceChips
          label="Status"
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={[
            { value: "", label: "All" },
            { value: "active", label: "Live" },
            { value: "hidden", label: "Hidden" },
            { value: "removed", label: "Removed" },
            { value: "expired", label: "Expired" },
          ]}
        />
      </div>
      {error && <p className="text-danger">{error}</p>}
      {!data && !error && <Loading />}
      {data?.items.length === 0 && <EmptyRow>No listings here.</EmptyRow>}
      {data && data.items.length > 0 && (
        <TableFrame>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Listing</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead className="text-right">Rent</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Reports</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="w-full max-w-0 min-w-56">
                    <Link
                      href={`/listings/${l.id}`}
                      className="block truncate font-medium hover:underline"
                    >
                      {l.title}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">
                      {l.area}, {l.city}
                    </p>
                  </TableCell>
                  <TableCell>{l.owner}</TableCell>
                  <TableCell className="tabular text-right">
                    {formatPrice(l.rentPrice)}
                  </TableCell>
                  <TableCell>
                    <Status
                      tone={
                        l.status === "active"
                          ? "success"
                          : l.status === "expired"
                            ? "neutral"
                            : "danger"
                      }
                    >
                      {STATUS_LABELS[l.status]}
                    </Status>
                    {l.hiddenReason && (
                      <p className="max-w-56 min-w-40 text-xs whitespace-normal text-muted-foreground">
                        {l.hiddenReason}
                      </p>
                    )}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "tabular text-right",
                      l.reports > 0
                        ? "font-semibold text-warning"
                        : "text-muted-foreground",
                    )}
                  >
                    {l.reports}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {l.status === "active" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setPending({ id: l.id, kind: "hide" })}
                        >
                          <EyeOff /> Hide
                        </Button>
                      )}
                      {(l.status === "hidden" || l.status === "removed") && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={async () => {
                            await runAdmin(
                              api,
                              `/admin/listings/${l.id}/restore`,
                              {},
                              reload,
                            );
                          }}
                        >
                          <RotateCcw /> Restore
                        </Button>
                      )}
                      {l.status !== "removed" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() =>
                            setPending({ id: l.id, kind: "remove" })
                          }
                        >
                          <Trash2 /> Remove
                        </Button>
                      )}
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
        open={pending !== null}
        title={
          pending?.kind === "remove"
            ? "Remove this listing"
            : "Hide this listing"
        }
        hint="The owner will see this reason on their dashboard."
        confirmLabel={pending?.kind === "remove" ? "Remove" : "Hide"}
        onClose={() => setPending(null)}
        onConfirm={(reason) =>
          runAdmin(
            api,
            `/admin/listings/${pending?.id}/${pending?.kind}`,
            { reason },
            reload,
            true,
          )
        }
      />
    </>
  );
}

export default function AdminListingsPage() {
  return (
    <Suspense>
      <ListingsBody />
    </Suspense>
  );
}
