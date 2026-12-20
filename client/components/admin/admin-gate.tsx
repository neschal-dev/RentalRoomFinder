"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ShieldAlert } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { useMe } from "@/components/use-me";

// Shows the admin pages to admins only. This is a convenience: the server refuses
// non-admins on every /admin request anyway, so the data is protected even without this.
export function AdminGate({ children }: { children: ReactNode }) {
  const me = useMe();
  if (!me) return <p className="text-muted-foreground">Checking access…</p>;
  if (me.role !== "admin") {
    return (
      <div className="flex flex-col items-center gap-3 py-20 text-center">
        <ShieldAlert className="size-8 text-muted-foreground" />
        <p className="font-semibold">Admins only</p>
        <p className="max-w-xs text-sm text-muted-foreground">
          Your account does not have access to this area.
        </p>
        <Link
          href="/account"
          className={buttonVariants({ variant: "outline" })}
        >
          Back to your dashboard
        </Link>
      </div>
    );
  }
  return <>{children}</>;
}
