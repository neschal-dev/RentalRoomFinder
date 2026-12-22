"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { Show, SignInButton } from "@clerk/nextjs";
import {
  Bell,
  Building2,
  LogIn,
  MessageCircle,
  PlusCircle,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useUnread } from "@/components/chat/use-unread";
import { AccountMenu } from "@/components/dashboard/account-menu";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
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
import { useMe } from "@/components/use-me";
import { DEMO } from "@/lib/demo";

const REMEMBER = "sidebar-open";

// The frame around every page except the admin area: one sidebar on the left, the page on
// the right. The sidebar starts open on the person's own pages (messages, listings) and
// collapsed on the browsing pages, where the photos need the room. Whatever the person
// chooses is remembered for the rest of the visit.
export function AppShell({
  children,
  defaultOpen,
}: {
  children: ReactNode;
  defaultOpen: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  // Messages puts its own list of people next to the sidebar, so there the sidebar starts
  // as a strip of icons. Opening it there is not remembered.
  const [onMessages, setOnMessages] = useState(false);
  const [openOnMessages, setOpenOnMessages] = useState(false);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(REMEMBER);
      // Reading the browser's storage can only happen after the page has loaded.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved !== null) setOpen(saved === "1");
    } catch {
      // Storage can be blocked; the default is fine then.
    }
  }, []);

  return (
    <SidebarProvider
      open={onMessages ? openOnMessages : open}
      onOpenChange={(next) => {
        if (onMessages) {
          setOpenOnMessages(next);
          return;
        }
        setOpen(next);
        try {
          sessionStorage.setItem(REMEMBER, next ? "1" : "0");
        } catch {
          // Not remembering is fine.
        }
      }}
    >
      <Suspense>
        <WatchPath onMessages={setOnMessages} />
      </Suspense>
      <AppSidebar />
      <SidebarInset className="min-w-0">{children}</SidebarInset>
    </SidebarProvider>
  );
}

// Reading the address needs its own Suspense boundary, so it sits in a part of its own.
function WatchPath({ onMessages }: { onMessages: (yes: boolean) => void }) {
  const pathname = usePathname();
  useEffect(() => {
    onMessages(pathname.startsWith("/account/messages"));
  }, [pathname, onMessages]);
  return null;
}

function AppSidebar() {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="flex-row items-center justify-between p-4 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:p-2">
        <Logo
          href="/"
          className="group-data-[collapsible=icon]:[&>span]:hidden"
        />
        <SidebarTrigger className="size-8" />
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          {/* Which line is highlighted depends on the address, which is only known at
              request time. Until then the same lines show with no highlight. */}
          <Suspense fallback={<NavList pathname="" />}>
            <NavWithPath />
          </Suspense>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="gap-3 p-4 group-data-[collapsible=icon]:p-2">
        {DEMO && (
          <p className="rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning group-data-[collapsible=icon]:hidden">
            Demo mode: you are looking at sample listings. Nothing is saved.
          </p>
        )}
        <SignedIn>
          <AccountMenu />
        </SignedIn>
        {!DEMO && (
          <Show when="signed-out">
            <SignInButton mode="redirect">
              <Button
                variant="outline"
                className="w-full group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-0"
                aria-label="Sign in"
              >
                <LogIn />
                <span className="group-data-[collapsible=icon]:hidden">
                  Sign in
                </span>
              </Button>
            </SignInButton>
          </Show>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}

function NavWithPath() {
  return <NavList pathname={usePathname()} />;
}

function NavList({ pathname }: { pathname: string }) {
  const unread = useUnread();
  const news = useUnread("/notifications/unread", 1);
  const me = useMe();
  const find =
    pathname === "/" ||
    pathname.startsWith("/listings") ||
    pathname.startsWith("/sign-");
  const mine =
    pathname.startsWith("/account/listings") &&
    !pathname.startsWith("/account/listings/new");

  return (
    <SidebarMenu>
      <Item href="/" label="Find a place" icon={Search} active={find} />

      {/* The person's own things. Signed-out visitors never see these. */}
      <SignedIn>
        <Item
          href="/account/messages"
          label="Messages"
          icon={MessageCircle}
          active={pathname.startsWith("/account/messages")}
          badge={unread}
        />
        <Item
          href="/account/notifications"
          label="Notifications"
          icon={Bell}
          active={pathname.startsWith("/account/notifications")}
          badge={news}
        />
        <Item
          href="/account/listings"
          label="My listings"
          icon={Building2}
          active={mine}
        />
        <Item
          href="/account/listings/new"
          label="Post a place"
          icon={PlusCircle}
          active={pathname.startsWith("/account/listings/new")}
        />
        {/* One extra line for admins, and only for them. */}
        {me?.role === "admin" && (
          <Item href="/admin" label="Admin" icon={ShieldCheck} active={false} />
        )}
      </SignedIn>
    </SidebarMenu>
  );
}

// Shows its content only to signed-in people. The demo build has no real sign-in, so it
// pretends everyone is signed in, which lets the pages be previewed.
function SignedIn({ children }: { children: ReactNode }) {
  if (DEMO) return <>{children}</>;
  return <Show when="signed-in">{children}</Show>;
}

function Item({
  href,
  label,
  icon: Icon,
  active,
  badge = 0,
}: {
  href: string;
  label: string;
  icon: typeof Search;
  active: boolean;
  badge?: number;
}) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={active}
        render={<Link href={href} />}
        tooltip={label}
        className="h-10"
      >
        <Icon />
        {/* Collapsed to icons, the number has no room, so a dot takes its place. */}
        {badge > 0 && (
          <span className="absolute top-1.5 right-1.5 hidden size-2 rounded-full bg-danger group-data-[collapsible=icon]:block" />
        )}
        <span>{label}</span>
      </SidebarMenuButton>
      {badge > 0 && (
        <SidebarMenuBadge className="bg-danger text-white">
          {badge}
        </SidebarMenuBadge>
      )}
    </SidebarMenuItem>
  );
}
