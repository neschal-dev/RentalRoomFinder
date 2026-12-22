"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  Activity,
  ArrowLeft,
  Building2,
  Flag,
  Users,
  LayoutDashboard,
  Search,
} from "lucide-react";
import { AccountMenu } from "@/components/dashboard/account-menu";
import { Logo } from "@/components/logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { DEMO } from "@/lib/demo";

// The sidebar of the admin area (only reachable by admins).
const ADMIN_NAV = [
  {
    href: "/admin",
    label: "Overview",
    icon: LayoutDashboard,
    isActive: (path: string) => path === "/admin",
  },
  {
    href: "/admin/reports",
    label: "Reports",
    icon: Flag,
    isActive: (path: string) => path.startsWith("/admin/reports"),
  },
  {
    href: "/admin/listings",
    label: "Listings",
    icon: Building2,
    isActive: (path: string) => path.startsWith("/admin/listings"),
  },
  {
    href: "/admin/users",
    label: "Users",
    icon: Users,
    isActive: (path: string) => path.startsWith("/admin/users"),
  },
  {
    href: "/admin/activity",
    label: "Activity log",
    icon: Activity,
    isActive: (path: string) => path.startsWith("/admin/activity"),
  },
];

// The frame of the admin area, built on shadcn's Sidebar: a fixed sidebar on wide screens
// and a slide-in menu on phones (the trigger in the top bar opens it).
export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <SidebarProvider>
      {/* collapsible="icon": the button in the top bar (or Ctrl+B) shrinks the sidebar to
          a thin strip of icons, and opens it again. */}
      <Sidebar collapsible="icon">
        <SidebarHeader className="gap-3 p-4 group-data-[collapsible=icon]:p-2">
          <div className="flex items-center justify-between gap-2 group-data-[collapsible=icon]:flex-col">
            <Logo
              href="/"
              className="group-data-[collapsible=icon]:[&>span]:hidden"
            />
            <SidebarTrigger className="size-8" />
          </div>
          <Link
            href="/"
            className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground group-data-[collapsible=icon]:hidden"
          >
            <ArrowLeft className="size-3.5" /> Back to the app
          </Link>
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarMenu>
              {ADMIN_NAV.map(({ href, label, icon: Icon, isActive }) => (
                <SidebarMenuItem key={href}>
                  <SidebarMenuButton
                    isActive={isActive(pathname)}
                    render={<Link href={href} />}
                    tooltip={label}
                    className="h-10"
                  >
                    <Icon />
                    <span>{label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="gap-3 p-4 group-data-[collapsible=icon]:p-2">
          {DEMO && (
            <p className="rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning group-data-[collapsible=icon]:hidden">
              Demo mode: you are looking at sample listings. Nothing is saved.
            </p>
          )}
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                render={<Link href="/listings" />}
                tooltip="Find a place"
                className="h-10 border border-sidebar-border bg-background"
              >
                <Search />
                <span>Find a place</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
          <AccountMenu />
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="min-w-0">
        {/* The top bar holds the button that collapses the sidebar (and opens the menu on
            phones). The logo shows here only on phones, where the sidebar is hidden. */}
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur md:hidden">
          <SidebarTrigger className="size-9" />
          <Logo href="/" className="md:hidden" />
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-8">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
