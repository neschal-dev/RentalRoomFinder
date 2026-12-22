import type { ReactNode } from "react";

// The title bar at the top of a signed-in page: full width, with a line under it, and an
// optional button on the right. The negative margins cancel the page's own padding, so the
// line runs from the sidebar to the edge of the screen.
export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="-mx-4 -mt-4 mb-4 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:-mx-5 sm:px-5">
      <div className="min-w-0">
        <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
        {description && (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}
