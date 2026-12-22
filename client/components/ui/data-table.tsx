import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// The box around a table: one thin border, small corners.
export function TableFrame({ children }: { children: ReactNode }) {
  return <div className="overflow-hidden rounded-md border">{children}</div>;
}

const DOT = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  neutral: "bg-muted-foreground",
};

// A status in a table: a coloured dot and a word. Quieter than a filled label, so a long
// list does not turn into a column of coloured blobs.
export function Status({
  tone,
  children,
}: {
  tone: keyof typeof DOT;
  children: ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <span className={cn("size-1.5 rounded-full", DOT[tone])} />
      {children}
    </span>
  );
}

// One line of text in place of a table that has no rows.
export function EmptyRow({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-md border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}
