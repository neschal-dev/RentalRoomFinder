import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

// A turning circle. Screen readers hear the label, because they cannot see it turn.
export function Spinner({
  className,
  label = "Loading",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <Loader2
      role="status"
      aria-label={label}
      className={cn("size-4 animate-spin", className)}
    />
  );
}

// For a part of a page that is still loading: the spinner in the middle of that space.
export function Loading({
  className,
  label,
}: {
  className?: string;
  label?: string;
}) {
  return (
    <div className={cn("flex justify-center py-10", className)}>
      <Spinner label={label} className="size-6 text-muted-foreground" />
    </div>
  );
}
