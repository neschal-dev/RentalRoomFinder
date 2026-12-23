"use client";

import Link from "next/link";
import { useState } from "react";
import { useClerk, useUser } from "@clerk/nextjs";
import {
  ArrowLeft,
  Bell,
  ChevronsUpDown,
  LogOut,
  Settings,
} from "lucide-react";
import { Avatar } from "@/components/chat/avatar";
import { useUnread } from "@/components/chat/use-unread";
import { NotificationList } from "@/components/notifications/notification-list";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useSidebar } from "@/components/ui/sidebar";
import { DEMO } from "@/lib/demo";
import { cn } from "@/lib/utils";

// The signed-in person at the bottom of the sidebar: their photo, their name and a small
// arrow. Clicking opens a menu with notifications, "Manage account" and "Sign out". A red dot
// on the photo means there is a notification they have not seen. When the sidebar is
// collapsed, only the photo is left.
export function AccountMenu() {
  if (DEMO) return <Menu name="Demo user" email="demo@findmeaplace.test" />;
  return <SignedInMenu />;
}

function SignedInMenu() {
  const { user } = useUser();
  const clerk = useClerk();
  return (
    <Menu
      name={user?.fullName ?? user?.username ?? "Your account"}
      email={user?.primaryEmailAddress?.emailAddress ?? ""}
      imageUrl={user?.imageUrl}
      onManage={() => clerk.openUserProfile()}
      onSignOut={() => clerk.signOut({ redirectUrl: "/" })}
    />
  );
}

function Menu({
  name,
  email,
  imageUrl,
  onManage,
  onSignOut,
}: {
  name: string;
  email: string;
  imageUrl?: string | null;
  onManage?: () => void;
  onSignOut?: () => void;
}) {
  const unread = useUnread("/notifications/unread", 1);
  const { isMobile, setOpenMobile } = useSidebar();
  const [open, setOpen] = useState(false);
  // The same popup shows either the short menu or, beside the sidebar, the notifications.
  const [showNews, setShowNews] = useState(false);

  const count = unread > 0 && (
    <span className="ml-auto rounded-sm bg-danger px-1.5 text-xs font-medium text-white">
      {unread}
    </span>
  );

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setShowNews(false); // always start at the menu
      }}
    >
      <PopoverTrigger
        render={
          <Row name={name} email={email} imageUrl={imageUrl} dot={unread > 0} />
        }
      />
      <PopoverContent
        side={showNews ? "right" : "top"}
        align={showNews ? "end" : "start"}
        sideOffset={showNews ? 16 : 4}
        className={showNews ? "w-[26rem] gap-0 p-0" : "w-60 gap-1 p-1.5"}
      >
        {showNews ? (
          <>
            <div className="flex items-center gap-2 border-b px-2 py-2">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Back"
                onClick={() => setShowNews(false)}
              >
                <ArrowLeft />
              </Button>
              <PopoverTitle className="text-base">Notifications</PopoverTitle>
            </div>
            <div className="max-h-[min(32rem,70dvh)] overflow-y-auto">
              <NotificationList onOpen={() => setOpen(false)} />
            </div>
          </>
        ) : (
          <>
            <div className="px-2.5 py-2">
              <p className="truncate text-sm font-semibold">{name}</p>
              <p className="truncate text-xs text-muted-foreground">{email}</p>
            </div>
            {/* A phone has no room beside the sidebar, so it gets the full page. */}
            {isMobile ? (
              <Link
                href="/account/notifications"
                onClick={() => {
                  setOpen(false);
                  setOpenMobile(false);
                }}
                className={cn(
                  buttonVariants({ variant: "ghost" }),
                  "justify-start",
                )}
              >
                <Bell /> Notifications {count}
              </Link>
            ) : (
              <Button
                variant="ghost"
                className="justify-start"
                onClick={() => setShowNews(true)}
              >
                <Bell /> Notifications {count}
              </Button>
            )}
            <Button
              variant="ghost"
              className="justify-start"
              onClick={onManage}
            >
              <Settings /> Manage account
            </Button>
            <Button
              variant="ghost"
              className="justify-start"
              onClick={onSignOut}
            >
              <LogOut /> Sign out
            </Button>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}

// The button itself. It is a plain element (not a Button) so the Popover can hand it its
// click handling.
function Row({
  name,
  email,
  imageUrl = null,
  dot,
  ...props
}: {
  name: string;
  email: string;
  imageUrl?: string | null;
  dot: boolean;
} & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      title={email}
      {...props}
      className="flex w-full cursor-pointer items-center gap-3 rounded-lg p-2 text-left transition-colors outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0"
    >
      <span className="relative shrink-0">
        <Avatar name={name} imageUrl={imageUrl} className="size-8" />
        {dot && (
          <span
            role="status"
            aria-label="New notifications"
            className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-danger ring-2 ring-sidebar"
          />
        )}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium group-data-[collapsible=icon]:hidden">
        {name}
      </span>
      <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden" />
    </button>
  );
}
