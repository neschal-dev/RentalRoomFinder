"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, EyeOff, Trash2 } from "lucide-react";
import { ReasonDialog } from "@/components/admin/reason-dialog";
import { runAdmin, useAdminGet } from "@/components/admin/use-admin";
import { Status, TableFrame, EmptyRow } from "@/components/ui/data-table";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { REPORT_REASON_LABELS, type ReportRow } from "@/lib/admin";
import { formatPrice, STATUS_LABELS } from "@/lib/listings";
import { Loading } from "@/components/ui/spinner";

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
      {!data && !error && <Loading />}
      {data?.length === 0 && (
        <EmptyRow>Nothing to review. Reported listings show up here.</EmptyRow>
      )}
      {data && data.length > 0 && (
        <TableFrame>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Listing</TableHead>
                <TableHead>What people said</TableHead>
                <TableHead className="text-right">Reports</TableHead>
                <TableHead>Now</TableHead>
                <TableHead className="text-right">Your decision</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((row) => (
                <TableRow key={row.listing.id}>
                  <TableCell className="w-full max-w-0 min-w-56">
                    <Link
                      href={`/listings/${row.listing.id}`}
                      className="block truncate font-medium hover:underline"
                    >
                      {row.listing.title}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">
                      {row.listing.area}, {row.listing.city} ·{" "}
                      {formatPrice(row.listing.rentPrice)} a month
                    </p>
                  </TableCell>
                  <TableCell>
                    {Object.entries(row.reasons).map(([reason, n]) => (
                      <p key={reason}>
                        {REPORT_REASON_LABELS[reason] ?? reason}
                        <span className="text-muted-foreground"> × {n}</span>
                      </p>
                    ))}
                  </TableCell>
                  <TableCell className="tabular text-right font-semibold">
                    {row.count}
                  </TableCell>
                  <TableCell>
                    <Status
                      tone={
                        row.listing.status === "active" ? "success" : "danger"
                      }
                    >
                      {STATUS_LABELS[row.listing.status]}
                    </Status>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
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
                        <Check /> Keep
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
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableFrame>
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
