"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { MessageCircle } from "lucide-react";
import { Avatar } from "@/components/chat/avatar";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { createApi } from "@/lib/api";
import { INBOX_POLL_MS, shortTime, type InboxRow } from "@/lib/chat";
import { DEMO } from "@/lib/demo";
import { cn } from "@/lib/utils";

const DEMO_INBOX: InboxRow[] = [
  {
    id: "demo-1",
    you: "tenant",
    other: { name: "Sita Shrestha", imageUrl: null },
    listing: {
      id: "x",
      title: "Room for students, Chaukot Road",
      area: "Chaukot Road",
      propertyType: "room",
    },
    lastMessage: {
      body: "Yes, you can visit at 5 pm tomorrow.",
      fromYou: false,
      createdAt: new Date().toISOString(),
    },
    lastMessageAt: new Date().toISOString(),
    unread: 2,
  },
  {
    id: "demo-2",
    you: "owner",
    other: { name: "Ram Karki", imageUrl: null },
    listing: {
      id: "y",
      title: "Sunny flat near Pulchowk",
      area: "Pulchowk",
      propertyType: "flat",
    },
    lastMessage: {
      body: "Is the rent negotiable?",
      fromYou: false,
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
    lastMessageAt: new Date(Date.now() - 86400000).toISOString(),
    unread: 0,
  },
];

// Every conversation the person is in, as a tenant or as an owner, newest first.
export default function InboxPage() {
  const { isLoaded, getToken } = useAuth();
  const [rows, setRows] = useState<InboxRow[] | null>(DEMO ? DEMO_INBOX : null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (DEMO || !isLoaded) return;
    const api = createApi(getToken);
    let stopped = false;
    const load = () =>
      api
        .get<InboxRow[]>("/conversations")
        .then((r) => {
          if (stopped) return;
          setRows(r.data);
          setError("");
        })
        .catch(() => !stopped && setError("Could not load your messages."));
    load();
    const timer = setInterval(load, INBOX_POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [isLoaded, getToken]);

  return (
    <>
      <PageHeader
        title="Messages"
        description="Conversations with owners and tenants."
      />
      {error && <p className="mb-4 text-danger">{error}</p>}
      {rows === null && !error && (
        <p className="text-muted-foreground">Loading…</p>
      )}
      {rows?.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-16 text-center">
          <MessageCircle className="size-8 text-muted-foreground" />
          <p className="font-semibold">No messages yet</p>
          <p className="max-w-xs text-sm text-muted-foreground">
            Open a place and use &quot;Message the owner&quot;. When someone
            writes about your places, it shows up here.
          </p>
          <Link
            href="/listings"
            className={buttonVariants({ variant: "outline" })}
          >
            Find a place
          </Link>
        </div>
      )}
      {rows && rows.length > 0 && (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                href={`/account/messages/${row.id}`}
                className="flex items-start gap-3 px-4 py-4 hover:bg-muted"
              >
                <Avatar
                  name={row.other.name}
                  imageUrl={row.other.imageUrl}
                  className="size-12"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span
                      className={cn(
                        "truncate text-sm",
                        row.unread > 0 ? "font-bold" : "font-semibold",
                      )}
                    >
                      {row.other.name}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {shortTime(row.lastMessageAt)}
                    </span>
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {row.listing?.title ?? "Removed place"}
                  </span>
                  <span
                    className={cn(
                      "mt-0.5 block truncate text-sm",
                      row.unread > 0
                        ? "font-medium text-foreground"
                        : "text-muted-foreground",
                    )}
                  >
                    {row.lastMessage?.fromYou && "You: "}
                    {row.lastMessage?.body}
                  </span>
                </span>
                {row.unread > 0 && (
                  <span className="mt-1 flex min-w-5 items-center justify-center rounded-full bg-foreground px-1.5 text-xs font-bold leading-5 text-background">
                    {row.unread}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
