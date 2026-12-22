"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { READ_EVENT } from "@/components/chat/use-unread";
import { EmptyRow, TableFrame } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { Loading } from "@/components/ui/spinner";
import { createApi } from "@/lib/api";
import { shortTime } from "@/lib/chat";
import { DEMO } from "@/lib/demo";
import { cn } from "@/lib/utils";

type Notification = {
  id: string;
  title: string;
  body: string | null;
  listingId: string | null;
  createdAt: string;
  read: boolean;
};

const DEMO_ROWS: Notification[] = [
  {
    id: "n1",
    title: 'An admin removed your listing "Luxury room, Thamel"',
    body: "Photos are not of this room",
    listingId: "x",
    createdAt: new Date().toISOString(),
    read: false,
  },
];

// What the site has to tell this person, newest first. Opening the page counts as reading,
// but the new ones stay marked until the person leaves, so they can see which they are.
export default function NotificationsPage() {
  const { isLoaded, getToken } = useAuth();
  const [rows, setRows] = useState<Notification[] | null>(
    DEMO ? DEMO_ROWS : null,
  );
  const [error, setError] = useState("");

  useEffect(() => {
    if (DEMO || !isLoaded) return;
    const api = createApi(getToken);
    api
      .get<Notification[]>("/notifications")
      .then(async (r) => {
        setRows(r.data);
        if (r.data.some((n) => !n.read)) {
          await api.post("/notifications/read");
          window.dispatchEvent(new Event(READ_EVENT));
        }
      })
      .catch(() => setError("Could not load your notifications."));
  }, [isLoaded, getToken]);

  return (
    <>
      <PageHeader
        title="Notifications"
        description="News about your listings and your account."
      />
      {error && <p className="text-danger">{error}</p>}
      {!rows && !error && <Loading />}
      {rows?.length === 0 && <EmptyRow>Nothing yet.</EmptyRow>}
      {rows && rows.length > 0 && (
        <TableFrame>
          <ul className="divide-y">
            {rows.map((n) => (
              <li
                key={n.id}
                className={cn(
                  "flex items-start gap-3 px-4 py-3",
                  !n.read && "bg-muted/50",
                )}
              >
                <span
                  aria-label={n.read ? undefined : "New"}
                  className={cn(
                    "mt-1.5 size-2 shrink-0 rounded-full",
                    !n.read && "bg-brand",
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{n.title}</p>
                  {n.body && (
                    <p className="text-sm text-muted-foreground">{n.body}</p>
                  )}
                  {n.listingId && (
                    <Link
                      href="/account/listings"
                      className="text-xs underline underline-offset-4"
                    >
                      See my listings
                    </Link>
                  )}
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {shortTime(n.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </TableFrame>
      )}
    </>
  );
}
