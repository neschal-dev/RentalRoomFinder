"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { EyeOff, RotateCcw, Trash2 } from "lucide-react";
import { ReasonDialog } from "@/components/admin/reason-dialog";
import { runAdmin, useAdminGet } from "@/components/admin/use-admin";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChoiceChips } from "@/components/ui/controls";
import { PageHeader } from "@/components/ui/page-header";
import type { AdminListing, Paged } from "@/lib/admin";
import { formatPrice, STATUS_LABELS } from "@/lib/listings";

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
      <div className="mb-4">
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
      {!data && !error && <p className="text-muted-foreground">Loading…</p>}
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        {data?.items.map((l) => (
          <li
            key={l.id}
            className="flex flex-wrap items-center gap-3 px-4 py-3"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-sm font-semibold">{l.title}</p>
                <Badge
                  tone={
                    l.status === "active"
                      ? "success"
                      : l.status === "expired"
                        ? "neutral"
                        : "danger"
                  }
                >
                  {STATUS_LABELS[l.status]}
                </Badge>
                {l.reports > 0 && (
                  <Badge tone="warning">{l.reports} reports</Badge>
                )}
              </div>
              <p className="truncate text-xs text-muted-foreground">
                {l.owner} · {l.area}, {l.city} · {formatPrice(l.rentPrice)}
                {l.hiddenReason && ` · ${l.hiddenReason}`}
              </p>
            </div>
            <div className="flex gap-1.5">
              {l.status === "active" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPending({ id: l.id, kind: "hide" })}
                >
                  <EyeOff /> Hide
                </Button>
              )}
              {(l.status === "hidden" || l.status === "removed") && (
                <Button
                  size="sm"
                  variant="outline"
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
                  variant="destructive"
                  onClick={() => setPending({ id: l.id, kind: "remove" })}
                >
                  <Trash2 /> Remove
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {data && data.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <Button
            size="sm"
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <span className="text-muted-foreground">
            Page {data.page} of {data.totalPages}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={page >= data.totalPages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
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
