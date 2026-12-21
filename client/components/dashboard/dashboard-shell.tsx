"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { UserButton } from "@clerk/nextjs";
import {
  Activity,
  ArrowLeft,
  Building2,
  Flag,
  ShieldCheck,
  Users,
  LayoutDashboard,
  MessageCircle,
  PlusCircle,
  Search,
} from "lucide-react";
import { useUnread } from "@/components/chat/use-unread";
import { useMe } from "@/components/use-me";
import { Logo } from "@/components/logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { buttonVariants } from "@/components/ui/button";
import { DEMO } from "@/lib/demo";
import { cn } from "@/lib/utils";

// Each line of the sidebar. `isActive` decides which one is highlighted for the current URL.
const NAV = [
  {
    href: "/account",
    label: "Overview",
    icon: LayoutDashboard,
    isActive: (path: string) => path === "/account",
  },
  {
    href: "/account/listings",
    label: "My listings",
    icon: Building2,
    // Also lights up on the edit page of a listing, but not on "Post a place".
    isActive: (path: string) =>
      path.startsWith("/account/listings") &&
      !path.startsWith("/account/listings/new"),
  },
  {
    href: "/account/messages",
    label: "Messages",
    icon: MessageCircle,
    isActive: (path: string) => path.startsWith("/account/messages"),
  },
  {
    href: "/account/listings/new",
    label: "Post a place",
    icon: PlusCircle,
    isActive: (path: string) => path.startsWith("/account/listings/new"),
  },
];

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

// The dashboard frame, built on shadcn's Sidebar: a fixed sidebar on wide screens
// and a slide-in menu on phones (the trigger in the top bar opens it).
export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const unread = useUnread();
  const me = useMe();
  const inAdmin = pathname.startsWith("/admin");
  // Admins get one extra line. Everyone else never sees it.
  const nav = inAdmin
    ? ADMIN_NAV
    : me?.role === "admin"
      ? [
          ...NAV,
          {
            href: "/admin",
            label: "Admin",
            icon: ShieldCheck,
            isActive: () => false,
          },
        ]
      : NAV;
  // An open conversation fills the whole area, like Messenger, with no page padding around it.
  const fullBleed = /^\/account\/messages\/[^/]+/.test(pathname);

  return (
    <SidebarProvider>
      {/* collapsible="icon": the button in the top bar (or Ctrl+B) shrinks the sidebar to
          a thin strip of icons, and opens it again. */}
      <Sidebar collapsible="icon">
        <SidebarHeader className="gap-3 p-4 group-data-[collapsible=icon]:p-2">
          <Logo
            href={inAdmin ? "/admin" : "/account"}
            className="group-data-[collapsible=icon]:[&>span]:hidden"
          />
          {inAdmin && (
            <Link
              href="/account"
              className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground group-data-[collapsible=icon]:hidden"
            >
              <ArrowLeft className="size-3.5" /> Back to your dashboard
            </Link>
          )}
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarMenu>
              {nav.map(({ href, label, icon: Icon, isActive }) => (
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
                  {href === "/account/messages" && unread > 0 && (
                    <SidebarMenuBadge className="bg-danger text-white">
                      {unread}
                    </SidebarMenuBadge>
                  )}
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
          <Link
            href="/listings"
            aria-label="Find a place"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "w-full justify-start group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0",
            )}
          >
            <Search />
            <span className="group-data-[collapsible=icon]:hidden">
              Find a place
            </span>
          </Link>
          {/* Clerk's own account menu: the photo and the person's name, with
              "Manage account" and "Sign out" inside. */}
          <div className="rounded-lg border border-sidebar-border bg-background px-3 py-2 group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0">
            <UserButton
              showName
              appearance={{
                elements: {
                  rootBox: "w-full",
                  userButtonBox: "w-full flex-row-reverse justify-end gap-3",
                  userButtonOuterIdentifier:
                    "max-w-40 truncate text-sm font-medium text-foreground group-data-[collapsible=icon]:hidden",
                },
              }}
            />
          </div>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className={cn(fullBleed && "h-dvh")}>
        {/* The top bar holds the button that collapses the sidebar (and opens the menu on
            phones). The logo shows here only on phones, where the sidebar is hidden. */}
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur md:h-12">
          <SidebarTrigger className="size-9" />
          <Logo href="/account" className="md:hidden" />
        </header>

        <main
          className={
            fullBleed
              ? "flex min-h-0 flex-1 flex-col"
              : "mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-8"
          }
        >
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
