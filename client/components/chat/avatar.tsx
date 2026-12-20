"use client";

import {
  Avatar as ShadAvatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

// A round profile picture (shadcn's Avatar). Without a picture, or if it fails to load,
// the first letter of the name is shown instead.
export function Avatar({
  name,
  imageUrl,
  className,
}: {
  name: string;
  imageUrl: string | null;
  className?: string;
}) {
  return (
    <ShadAvatar className={cn("size-10", className)}>
      {imageUrl && <AvatarImage src={imageUrl} alt="" />}
      <AvatarFallback className="font-bold text-foreground">
        {name.charAt(0).toUpperCase()}
      </AvatarFallback>
    </ShadAvatar>
  );
}
