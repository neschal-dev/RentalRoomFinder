import Link from "next/link";
import { Eye, ImageOff, Pencil, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Status } from "@/components/ui/data-table";
import { TableCell, TableRow } from "@/components/ui/table";
import { RenewButton } from "@/components/dashboard/renew-button";
import {
  STATUS_LABELS,
  formatDate,
  formatPrice,
  type ListingStatus,
  type MyListing,
} from "@/lib/listings";

const STATUS_TONE: Record<
  ListingStatus,
  "success" | "warning" | "neutral" | "danger"
> = {
  active: "success",
  pending_payment: "warning",
  expired: "neutral",
  hidden: "danger",
  removed: "neutral",
};

// The one thing an owner wants to know about the dates: how long it stays up, or when it ended.
function dateLine(listing: MyListing) {
  if (!listing.expiresAt) return null;
  if (listing.status === "active")
    return `Until ${formatDate(listing.expiresAt)}`;
  if (listing.status === "expired")
    return `Ended ${formatDate(listing.expiresAt)}`;
  return null;
}

// One row of the "My listings" table. On a phone the rent and status columns are hidden and
// their text moves under the title, so nothing needs sideways scrolling.
export function MyListingRow({
  listing,
  onDelete,
  onRenew,
}: {
  listing: MyListing;
  onDelete: (id: string) => void;
  // It must throw if the server refuses.
  onRenew: (id: string) => Promise<void>;
}) {
  const cover = listing.media.find((m) => m.mediaType === "image");
  const ended =
    listing.status === "expired" || listing.status === "pending_payment";
  const reason =
    listing.status === "hidden" || listing.status === "removed"
      ? listing.hiddenReason
      : null;
  const until = dateLine(listing);

  // Shown in their own column on wide screens, and under the text on a phone.
  const actions = (
    <>
      {ended && (
        <RenewButton
          label="Renew 30 days"
          onRenew={() => onRenew(listing.id)}
        />
      )}
      {listing.status === "active" && (
        <Link
          href={`/listings/${listing.id}`}
          aria-label={`View ${listing.title}`}
          title="View"
          className={buttonVariants({ variant: "ghost", size: "icon" })}
        >
          <Eye />
        </Link>
      )}
      {listing.status !== "removed" && (
        <>
          <Link
            href={`/account/listings/${listing.id}/edit`}
            aria-label={`Edit ${listing.title}`}
            title="Edit"
            className={buttonVariants({ variant: "ghost", size: "icon" })}
          >
            <Pencil />
          </Link>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Delete ${listing.title}`}
            title="Delete"
            className="text-muted-foreground hover:text-destructive"
            onClick={() => onDelete(listing.id)}
          >
            <Trash2 />
          </Button>
        </>
      )}
    </>
  );

  return (
    <TableRow>
      <TableCell className="w-full max-w-0 whitespace-normal">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground">
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={cover.url}
                alt=""
                loading="lazy"
                className="size-full object-cover"
              />
            ) : (
              <ImageOff className="size-4" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate font-medium">{listing.title}</p>
            <p className="truncate text-xs text-muted-foreground">
              {listing.area}, {listing.city}
            </p>
            <p className="text-xs text-muted-foreground md:hidden">
              {formatPrice(listing.rentPrice)} · {STATUS_LABELS[listing.status]}
            </p>
            {reason && <p className="mt-1 text-xs text-danger">{reason}</p>}
            <div className="mt-2 flex items-center gap-1 md:hidden">
              {actions}
            </div>
          </div>
        </div>
      </TableCell>
      <TableCell className="tabular hidden md:table-cell">
        {formatPrice(listing.rentPrice)}
      </TableCell>
      <TableCell className="hidden md:table-cell">
        <Status tone={STATUS_TONE[listing.status]}>
          {STATUS_LABELS[listing.status]}
        </Status>
        {until && <p className="text-xs text-muted-foreground">{until}</p>}
      </TableCell>
      <TableCell className="hidden md:table-cell">
        <div className="flex items-center justify-end gap-1">{actions}</div>
      </TableCell>
    </TableRow>
  );
}
