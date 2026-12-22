"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { Show, SignInButton } from "@clerk/nextjs";
import {
  Building2,
  ChevronRight,
  LogIn,
  MessageCircle,
  PlusCircle,
  Search,
  ShieldCheck,
} from "lucide-react";
import { Avatar } from "@/components/chat/avatar";
import { useInbox } from "@/components/chat/use-inbox";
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
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { useMe } from "@/components/use-me";
import { DEMO } from "@/lib/demo";
import { cn } from "@/lib/utils";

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
        <MessagesMenu pathname={pathname} unread={unread} />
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

// "Messages" as a dropdown. Unfolded, it lists the people the person talks to (newest
// first, with their unread count); clicking one opens that chat. While the sidebar is
// collapsed to icons there is no room for the list, so the icon opens the inbox instead.
function MessagesMenu({
  pathname,
  unread,
}: {
  pathname: string;
  unread: number;
}) {
  const router = useRouter();
  const { state, isMobile } = useSidebar();
  const [open, setOpen] = useState(pathname.startsWith("/account/messages"));
  const rail = state === "collapsed" && !isMobile;
  // The strip of icons has no room for the list, so there is nothing to load for it.
  const { rows } = useInbox(open && !rail);

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={
          rail
            ? pathname.startsWith("/account/messages")
            : pathname === "/account/messages"
        }
        tooltip="Messages"
        className="h-10"
        aria-expanded={open}
        onClick={() =>
          rail ? router.push("/account/messages") : setOpen(!open)
        }
      >
        <MessageCircle />
        {rail && unread > 0 && (
          <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-danger" />
        )}
        <span>Messages</span>
        <ChevronRight
          className={cn(
            "ml-auto transition-transform group-data-[collapsible=icon]:hidden",
            open && "rotate-90",
          )}
        />
      </SidebarMenuButton>
      {unread > 0 && (
        <SidebarMenuBadge className="right-8 bg-danger text-white">
          {unread}
        </SidebarMenuBadge>
      )}

      {open && (
        <SidebarMenuSub>
          {rows === null && (
            <li className="px-2 py-1 text-xs text-muted-foreground">
              Loading…
            </li>
          )}
          {rows?.length === 0 && (
            <li className="px-2 py-1 text-xs text-muted-foreground">
              No messages yet
            </li>
          )}
          {rows?.slice(0, 8).map((row) => (
            <SidebarMenuSubItem key={row.id}>
              <SidebarMenuSubButton
                render={<Link href={`/account/messages/${row.id}`} />}
                isActive={pathname === `/account/messages/${row.id}`}
                className="h-10 gap-2.5"
              >
                <Avatar
                  name={row.other.name}
                  imageUrl={row.other.imageUrl}
                  className="size-6 text-xs"
                />
                <span
                  className={cn(
                    "min-w-0 flex-1 truncate",
                    row.unread > 0 && "font-semibold",
                  )}
                >
                  {row.other.name}
                </span>
                {row.unread > 0 && (
                  <span className="flex min-w-5 shrink-0 items-center justify-center rounded-full bg-danger px-1.5 text-[11px] leading-5 font-bold text-white">
                    {row.unread}
                  </span>
                )}
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          ))}
          {rows && rows.length > 0 && (
            <SidebarMenuSubItem>
              <SidebarMenuSubButton
                render={<Link href="/account/messages" />}
                size="sm"
                className="text-muted-foreground"
              >
                <span>See all messages</span>
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          )}
        </SidebarMenuSub>
      )}
    </SidebarMenuItem>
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
