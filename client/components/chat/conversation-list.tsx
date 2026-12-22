"use client";

import Link from "next/link";
import { useState } from "react";
import { Search } from "lucide-react";
import { Avatar } from "@/components/chat/avatar";
import { useInbox } from "@/components/chat/use-inbox";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { shortTime, type InboxRow } from "@/lib/chat";
import { cn } from "@/lib/utils";
import { Loading } from "@/components/ui/spinner";

// Keeps the chats whose person or place contains what was typed.
function matching(rows: InboxRow[], text: string) {
  const wanted = text.trim().toLowerCase();
  if (!wanted) return rows;
  return rows.filter((row) =>
    `${row.other.name} ${row.listing?.title ?? ""}`
      .toLowerCase()
      .includes(wanted),
  );
}

// The column of chats on the left of the Messages screen, newest first.
export function ConversationList({ activeId }: { activeId?: string }) {
  const { rows, error } = useInbox();
  const [text, setText] = useState("");
  const shown = rows ? matching(rows, text) : [];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-3 px-3 pt-3 pb-2">
        <div className="flex h-9 items-center gap-2">
          {/* Phones only: opens the sidebar menu. */}
          <SidebarTrigger className="size-9 md:hidden" />
          <h1 className="text-lg font-semibold tracking-tight">Chats</h1>
        </div>
        <InputGroup className="h-9">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Search by name or place"
            aria-label="Search chats"
          />
        </InputGroup>
      </div>

      <ul className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-2">
        {error && <li className="px-2 py-2 text-sm text-danger">{error}</li>}
        {rows === null && !error && (
          <li>
            <Loading />
          </li>
        )}
        {rows?.length === 0 && (
          <li className="px-2 py-6 text-sm text-muted-foreground">
            No messages yet. Open a place and use &quot;Message the owner&quot;.
          </li>
        )}
        {rows && rows.length > 0 && shown.length === 0 && (
          <li className="px-2 py-6 text-sm text-muted-foreground">
            No chat matches &quot;{text}&quot;.
          </li>
        )}
        {shown.map((row) => {
          const active = row.id === activeId;
          // The open chat is being read, so it never shows as unread.
          const unread = active ? 0 : row.unread;
          return (
            <li key={row.id}>
              <Link
                href={`/account/messages/${row.id}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-md px-2 py-2",
                  active ? "bg-muted" : "hover:bg-muted/60",
                )}
              >
                <Avatar
                  name={row.other.name}
                  imageUrl={row.other.imageUrl}
                  className="size-11"
                />
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block truncate text-sm",
                      unread > 0 ? "font-bold" : "font-medium",
                    )}
                  >
                    {row.other.name}
                  </span>
                  <span
                    className={cn(
                      "flex gap-1 text-xs",
                      unread > 0
                        ? "font-semibold text-foreground"
                        : "text-muted-foreground",
                    )}
                  >
                    <span className="truncate">
                      {row.lastMessage?.fromYou && "You: "}
                      {row.lastMessage?.body}
                    </span>
                    <span className="shrink-0">
                      · {shortTime(row.lastMessageAt)}
                    </span>
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {row.listing?.title ?? "Removed place"}
                  </span>
                </span>
                {unread > 0 && (
                  <span
                    aria-label={`${unread} unread`}
                    className="size-2.5 shrink-0 rounded-full bg-brand"
                  />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
