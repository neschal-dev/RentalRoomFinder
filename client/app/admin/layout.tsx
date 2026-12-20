import { Suspense, type ReactNode } from "react";
import { auth } from "@clerk/nextjs/server";
import { AdminGate } from "@/components/admin/admin-gate";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { DEMO } from "@/lib/demo";

async function RequireSignIn({ children }: { children: ReactNode }) {
  if (!DEMO) await auth.protect();
  return (
    <DashboardShell>
      <AdminGate>{children}</AdminGate>
    </DashboardShell>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense>
      <RequireSignIn>{children}</RequireSignIn>
    </Suspense>
  );
}
