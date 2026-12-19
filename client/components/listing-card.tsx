import Link from "next/link";
import { Clock, ImageOff } from "lucide-react";
import {
  FURNISHING_LABELS,
  capitalize,
  formatPrice,
  isNew,
  type ListingCard,
} from "@/lib/listings";
import { FairPriceBadge } from "@/components/fair-price";
import { cn } from "@/lib/utils";

// One place in a grid or a row. The photo does the talking, with no box around the card.
//   Room in Banepa Bazaar            <- bold
//   1 bedroom · Unfurnished          <- grey
//   Rs 9,500 month                   <- price in bold
// `active` is true while the matching pin on the map is hovered or chosen.
export function ListingCardView({
  listing,
  active = false,
  onHover,
}: {
  listing: ListingCard;
  active?: boolean;
  onHover?: (hovering: boolean) => void;
}) {
  const hasPhoto = listing.cover?.mediaType === "image";

  return (
    <Link
      href={`/listings/${listing.id}`}
      className="group block"
      // Handlers are only added when a parent asks for them. In server-drawn rows there are
      // none, because a server component cannot pass functions to a client component.
      {...(onHover && {
        onMouseEnter: () => onHover(true),
        onMouseLeave: () => onHover(false),
      })}
    >
      <div
        className={cn(
          "relative aspect-[20/19] overflow-hidden rounded-2xl bg-muted ring-2 ring-transparent transition-shadow",
          active && "ring-foreground",
        )}
      >
        {hasPhoto ? (
          // Photos come from any website the owner pastes, so a plain <img> is used.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={listing.cover!.url}
            alt=""
            loading="lazy"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground">
            <ImageOff className="size-8" aria-hidden="true" />
          </div>
        )}
        {isNew(listing.createdAt) && (
          <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-xs font-bold text-neutral-900 shadow-sm">
            New
          </span>
        )}
      </div>

      <div className="mt-3 space-y-0.5 text-[15px] leading-snug">
        <p className="line-clamp-1 font-semibold">
          {capitalize(listing.propertyType)} in {listing.area}
        </p>
        <p className="line-clamp-1 text-muted-foreground">
          {listing.bedrooms} {listing.bedrooms === 1 ? "bedroom" : "bedrooms"} ·{" "}
          {FURNISHING_LABELS[listing.furnishing]}
        </p>
        {listing.travelMinutes !== undefined && (
          <p className="flex items-center gap-1.5 text-muted-foreground">
            <Clock className="size-3.5" aria-hidden="true" />
            {listing.travelMinutes === null
              ? "Travel time unavailable"
              : listing.travelMinutes === 0
                ? "At your destination"
                : `${listing.travelMinutes} min to your destination`}
          </p>
        )}
        <p className="pt-1">
          <span className="font-bold">{formatPrice(listing.rentPrice)}</span>
          <span className="text-muted-foreground"> month</span>
          <FairPriceBadge label={listing.fairPriceLabel} />
        </p>
      </div>
    </Link>
  );
}
