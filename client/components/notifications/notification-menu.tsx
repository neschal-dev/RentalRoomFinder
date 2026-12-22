"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell } from "lucide-react";
import { useUnread } from "@/components/chat/use-unread";
import { NotificationList } from "@/components/notifications/notification-list";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

// The "Notifications" line of the sidebar. It opens a panel over the page, like YouTube's
// bell. A phone has no room beside the sidebar, so there it goes to the full page.
export function NotificationMenu({ active }: { active: boolean }) {
  const unread = useUnread("/notifications/unread", 1);
  const { isMobile } = useSidebar();
  const [open, setOpen] = useState(false);

  const inside = (
    <>
      <Bell />
      {/* Collapsed to icons, the number has no room, so a dot takes its place. */}
      {unread > 0 && (
        <span className="absolute top-1.5 right-1.5 hidden size-2 rounded-full bg-danger group-data-[collapsible=icon]:block" />
      )}
      <span>Notifications</span>
    </>
  );
  const badge = unread > 0 && (
    <SidebarMenuBadge className="bg-danger text-white">
      {unread}
    </SidebarMenuBadge>
  );

  if (isMobile) {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton
          isActive={active}
          render={<Link href="/account/notifications" />}
          className="h-10"
        >
          {inside}
        </SidebarMenuButton>
        {badge}
      </SidebarMenuItem>
    );
  }

  return (
    <SidebarMenuItem>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          title="Notifications"
          render={
            <SidebarMenuButton isActive={active || open} className="h-10" />
          }
        >
          {inside}
        </PopoverTrigger>
        <PopoverContent
          side="right"
          align="start"
          sideOffset={16}
          className="w-[26rem] gap-0 p-0"
        >
          <PopoverTitle className="border-b px-4 py-3 text-base">
            Notifications
          </PopoverTitle>
          <div className="max-h-[min(32rem,70dvh)] overflow-y-auto">
            <NotificationList onOpen={() => setOpen(false)} />
          </div>
        </PopoverContent>
      </Popover>
      {badge}
    </SidebarMenuItem>
  );
}
