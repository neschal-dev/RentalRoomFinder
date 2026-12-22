"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { Building2, PlusCircle } from "lucide-react";
import { MyListingRow } from "@/components/dashboard/my-listing-row";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ChoiceChips } from "@/components/ui/controls";
import { EmptyRow, TableFrame } from "@/components/ui/data-table";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/ui/page-header";
import { createApi } from "@/lib/api";
import { DEMO, sampleMine } from "@/lib/demo";
import type { MyListing } from "@/lib/listings";

// The filters above the table. An owner mostly asks: what is live, and what needs me?
const FILTERS = [
  { value: "all", label: "All", has: () => true },
  {
    value: "live",
    label: "Live",
    has: (l: MyListing) => l.status === "active",
  },
  {
    value: "ended",
    label: "Ended",
    has: (l: MyListing) =>
      l.status === "expired" || l.status === "pending_payment",
  },
  {
    value: "blocked",
    label: "Hidden or removed",
    has: (l: MyListing) => l.status === "hidden" || l.status === "removed",
  },
];

// The owner's own listings, with edit and delete.
export default function MyListingsPage() {
  return (
    <>
      <PageHeader
        title="My listings"
        description="Everything you have posted, live or not."
        action={
          <Link
            href="/account/listings/new"
            className={buttonVariants({ variant: "brand" })}
          >
            <PlusCircle /> Post a place
          </Link>
        }
      />
      {/* useSearchParams needs a Suspense boundary. */}
      <Suspense
        fallback={
          <p className="text-muted-foreground">Loading your listings…</p>
        }
      >
        <MyListings />
      </Suspense>
    </>
  );
}

function Notice({
  tone,
  children,
}: {
  tone: "success" | "warning";
  children: React.ReactNode;
}) {
  const color =
    tone === "success"
      ? "bg-success-soft text-success"
      : "bg-warning-soft text-warning";
  return (
    <p className={`mb-4 rounded-lg px-4 py-3 text-sm ${color}`}>{children}</p>
  );
}

function MyListings() {
  const { isLoaded, getToken } = useAuth();
  const search = useSearchParams();
  const [items, setItems] = useState<MyListing[] | null>(
    DEMO ? sampleMine() : null,
  );
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    if (DEMO || !isLoaded) return;
    createApi(getToken)
      .get<MyListing[]>("/listings/mine")
      .then((response) => setItems(response.data))
      .catch(() => setError("Could not load your listings."));
  }, [isLoaded, getToken]);

  async function remove(id: string) {
    if (!window.confirm("Delete this listing? This cannot be undone.")) return;
    try {
      if (!DEMO) await createApi(getToken).delete(`/listings/${id}`);
      setItems((list) => list?.filter((l) => l.id !== id) ?? null);
    } catch {
      setError("Could not delete the listing. Try again.");
    }
  }

  // Puts an ended listing back online. Free. The server answers with the updated listing.
  async function renew(id: string) {
    if (DEMO) {
      setError("Renewing is switched off in demo mode.");
      return;
    }
    const response = await createApi(getToken).post<MyListing>(
      `/listings/${id}/renew`,
    );
    setItems(
      (list) => list?.map((l) => (l.id === id ? response.data : l)) ?? null,
    );
  }

  const created = search.get("created");
  const current = FILTERS.find((f) => f.value === filter) ?? FILTERS[0]!;
  const shown = items?.filter(current.has) ?? [];

  return (
    <>
      {created === "active" && (
        <Notice tone="success">
          Your listing is live. It stays visible for 30 days.
        </Notice>
      )}
      {search.get("saved") && <Notice tone="success">Changes saved.</Notice>}

      {error && (
        <Card className="mb-4 border-danger/40 bg-danger-soft p-4 text-danger">
          {error}
        </Card>
      )}
      {!items && !error && (
        <p className="text-muted-foreground">Loading your listings…</p>
      )}

      {items && items.length === 0 && (
        <Card className="flex flex-col items-center gap-3 rounded-md border-dashed px-6 py-16 text-center">
          <Building2
            className="size-10 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="font-display text-xl font-semibold">
            You have not posted a place yet
          </p>
          <p className="max-w-sm text-muted-foreground">
            Posting is free. Your listing goes live as soon as you save it.
          </p>
          <Link
            href="/account/listings/new"
            className={buttonVariants({ variant: "brand" })}
          >
            <PlusCircle /> Post your first place
          </Link>
        </Card>
      )}

      {items && items.length > 0 && (
        <>
          <div className="mb-3">
            <ChoiceChips
              label="Show"
              value={filter}
              onChange={setFilter}
              options={FILTERS.map((f) => ({
                value: f.value,
                label: `${f.label} (${items.filter(f.has).length})`,
              }))}
            />
          </div>
          {shown.length === 0 ? (
            <EmptyRow>Nothing in this group.</EmptyRow>
          ) : (
            <TableFrame>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Place</TableHead>
                    <TableHead className="hidden md:table-cell">
                      Rent a month
                    </TableHead>
                    <TableHead className="hidden md:table-cell">
                      Status
                    </TableHead>
                    <TableHead className="hidden text-right md:table-cell">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shown.map((l) => (
                    <MyListingRow
                      key={l.id}
                      listing={l}
                      onDelete={remove}
                      onRenew={renew}
                    />
                  ))}
                </TableBody>
              </Table>
            </TableFrame>
          )}
        </>
      )}
    </>
  );
}
