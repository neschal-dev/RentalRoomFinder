import { Avatar } from "@/components/chat/avatar";
import type { ListingOwner } from "@/lib/listings";

// "Listed by Sita Shrestha, member since Oct 2026", with their profile picture.
export function OwnerCard({ owner }: { owner: ListingOwner }) {
  const since = owner.memberSince
    ? new Date(owner.memberSince).toLocaleDateString("en-GB", {
        month: "short",
        year: "numeric",
      })
    : null;
  return (
    <div className="flex items-center gap-3">
      <Avatar name={owner.name} imageUrl={owner.imageUrl} className="size-12" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">Listed by</p>
        <p className="truncate text-sm font-bold">{owner.name}</p>
        {since && (
          <p className="text-xs text-muted-foreground">Member since {since}</p>
        )}
      </div>
    </div>
  );
}
