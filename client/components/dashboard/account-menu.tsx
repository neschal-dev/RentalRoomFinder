"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import { ChevronsUpDown, LogOut, Settings } from "lucide-react";
import { Avatar } from "@/components/chat/avatar";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { DEMO } from "@/lib/demo";

// The signed-in person at the bottom of the sidebar: their photo, their name and a small
// arrow. Clicking opens a menu with "Manage account" and "Sign out" (both Clerk's own).
// When the sidebar is collapsed, only the photo is left.
export function AccountMenu() {
  if (DEMO) return <Row name="Demo user" email="demo@findmeaplace.test" />;
  return <SignedInMenu />;
}

function SignedInMenu() {
  const { user } = useUser();
  const clerk = useClerk();
  const name = user?.fullName ?? user?.username ?? "Your account";
  const email = user?.primaryEmailAddress?.emailAddress ?? "";

  return (
    <Popover>
      <PopoverTrigger
        render={<Row name={name} email={email} imageUrl={user?.imageUrl} />}
      />
      <PopoverContent side="top" align="start" className="w-60 gap-1 p-1.5">
        <div className="px-2.5 py-2">
          <p className="truncate text-sm font-semibold">{name}</p>
          <p className="truncate text-xs text-muted-foreground">{email}</p>
        </div>
        <Button
          variant="ghost"
          className="justify-start"
          onClick={() => clerk.openUserProfile()}
        >
          <Settings /> Manage account
        </Button>
        <Button
          variant="ghost"
          className="justify-start"
          onClick={() => clerk.signOut({ redirectUrl: "/" })}
        >
          <LogOut /> Sign out
        </Button>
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
  ...props
}: {
  name: string;
  email: string;
  imageUrl?: string | null;
} & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      title={email}
      {...props}
      className="flex w-full cursor-pointer items-center gap-3 rounded-lg p-2 text-left transition-colors outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0"
    >
      <Avatar name={name} imageUrl={imageUrl} className="size-8" />
      <span className="min-w-0 flex-1 truncate text-sm font-medium group-data-[collapsible=icon]:hidden">
        {name}
      </span>
      <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden" />
    </button>
  );
}
