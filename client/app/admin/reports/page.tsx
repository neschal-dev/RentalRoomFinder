"use client";

import { useState } from "react";
import { Check, EyeOff, Trash2 } from "lucide-react";
import { ReasonDialog } from "@/components/admin/reason-dialog";
import { runAdmin, useAdminGet } from "@/components/admin/use-admin";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { REPORT_REASON_LABELS, type ReportRow } from "@/lib/admin";
import { formatPrice, STATUS_LABELS } from "@/lib/listings";

const DEMO_REPORTS: ReportRow[] = [
  {
    listing: {
      id: "d1",
      title: "Luxury room, Thamel",
      area: "Thamel",
      city: "Kathmandu",
      propertyType: "room",
      rentPrice: 3000,
      status: "hidden",
      hiddenReason:
        "Hidden automatically after several reports. An admin will review it.",
      ownerId: "o1",
    },
    count: 3,
    reasons: { scam: 2, wrong_price: 1 },
    latest: new Date().toISOString(),
  },
];

type Pending = { id: string; kind: "hide" | "remove" } | null;

// Listings that people reported and nobody has looked at yet. The admin decides each one.
export default function ReportsPage() {
  const { data, error, reload, api } = useAdminGet<ReportRow[]>(
    "/admin/reports",
    DEMO_REPORTS,
  );
  const [pending, setPending] = useState<Pending>(null);

  return (
    <>
      <PageHeader
        title="Reports"
        description="Listings that people reported. Three different reports hide a listing until you decide."
      />
      {error && <p className="text-danger">{error}</p>}
      {!data && !error && <p className="text-muted-foreground">Loading…</p>}
      {data?.length === 0 && (
        <p className="rounded-2xl border border-dashed border-border py-16 text-center text-muted-foreground">
          Nothing to review. Reported listings show up here.
        </p>
      )}
      <ul className="space-y-3">
        {data?.map((row) => (
          <li
            key={row.listing.id}
            className="rounded-2xl border border-border bg-card p-5"
          >
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold">{row.listing.title}</p>
              <Badge
                tone={row.listing.status === "active" ? "success" : "danger"}
              >
                {STATUS_LABELS[row.listing.status]}
              </Badge>
              <Badge tone="warning">
                {row.count} {row.count === 1 ? "report" : "reports"}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {row.listing.area}, {row.listing.city} ·{" "}
              {row.listing.propertyType} · {formatPrice(row.listing.rentPrice)}{" "}
              a month
            </p>
            <p className="mt-2 text-sm">
              {Object.entries(row.reasons)
                .map(
                  ([reason, n]) =>
                    `${REPORT_REASON_LABELS[reason] ?? reason} (${n})`,
                )
                .join(", ")}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={async () => {
                  await runAdmin(
                    api,
                    `/admin/listings/${row.listing.id}/keep`,
                    {},
                    reload,
                  );
                }}
              >
                <Check /> Keep it live
              </Button>
              {row.listing.status === "active" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setPending({ id: row.listing.id, kind: "hide" })
                  }
                >
                  <EyeOff /> Hide
                </Button>
              )}
              <Button
                size="sm"
                variant="destructive"
                onClick={() =>
                  setPending({ id: row.listing.id, kind: "remove" })
                }
              >
                <Trash2 /> Remove
              </Button>
            </div>
          </li>
        ))}
      </ul>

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
