"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { EllipsisVertical, ShieldCheck, Trash2 } from "lucide-react";
import { READ_EVENT } from "@/components/chat/use-unread";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Loading } from "@/components/ui/spinner";
import { createApi } from "@/lib/api";
import { timeAgo } from "@/lib/chat";
import { DEMO } from "@/lib/demo";

type Notification = {
  id: string;
  title: string;
  body: string | null;
  listingId: string | null;
  imageUrl: string | null;
  createdAt: string;
  read: boolean;
};

const HOUR = 3600 * 1000;
const DEMO_ROWS: Notification[] = [
  {
    id: "n1",
    title: 'An admin removed your listing "Luxury room, Thamel"',
    body: "Photos are not of this room",
    listingId: "x",
    imageUrl: null,
    createdAt: new Date(Date.now() - HOUR).toISOString(),
    read: false,
  },
  {
    id: "n2",
    title: 'Your listing "Sunny flat near Pulchowk" is live again',
    body: "An admin restored it.",
    listingId: "y",
    imageUrl: null,
    createdAt: new Date(Date.now() - 26 * HOUR).toISOString(),
    read: true,
  },
];

// The person's notifications, split into new and earlier like YouTube's. Showing the list
// counts as reading it, but the new ones keep their dot until the list is closed.
export function NotificationList({ onOpen }: { onOpen?: () => void }) {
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

  async function remove(id: string) {
    try {
      if (!DEMO) await createApi(getToken).delete(`/notifications/${id}`);
      setRows((list) => list?.filter((n) => n.id !== id) ?? null);
    } catch {
      setError("Could not remove it. Try again.");
    }
  }

  if (!rows) {
    return error ? (
      <p className="p-4 text-sm text-danger">{error}</p>
    ) : (
      <Loading />
    );
  }
  if (rows.length === 0) {
    return (
      <p className="px-4 py-10 text-center text-sm text-muted-foreground">
        No notifications yet.
      </p>
    );
  }

  const groups = [
    { name: "New", rows: rows.filter((n) => !n.read) },
    { name: "Earlier", rows: rows.filter((n) => n.read) },
  ].filter((group) => group.rows.length > 0);

  return (
    <div className="divide-y">
      {error && <p className="px-4 py-2 text-sm text-danger">{error}</p>}
      {groups.map((group) => (
        <section key={group.name} className="py-1">
          <h3 className="px-4 py-2 text-sm text-muted-foreground">
            {group.name}
          </h3>
          <ul>
            {group.rows.map((n) => (
              <li
                key={n.id}
                className="relative flex items-start gap-3 py-2.5 pr-2 pl-4 hover:bg-muted"
              >
                {!n.read && (
                  <span
                    aria-label="New"
                    className="absolute top-6 left-1.5 size-1.5 rounded-full bg-brand"
                  />
                )}
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted">
                  <ShieldCheck className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  {/* The link stretches over the whole row, so anywhere opens it. */}
                  {n.listingId ? (
                    <Link
                      href="/account/listings"
                      onClick={onOpen}
                      className="text-sm font-medium after:absolute after:inset-0"
                    >
                      {n.title}
                    </Link>
                  ) : (
                    <p className="text-sm font-medium">{n.title}</p>
                  )}
                  {n.body && (
                    <p className="text-sm text-muted-foreground">{n.body}</p>
                  )}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {timeAgo(n.createdAt)}
                  </p>
                </div>
                {n.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={n.imageUrl}
                    alt=""
                    className="h-12 w-20 shrink-0 rounded-md bg-muted object-cover"
                  />
                )}
                <Popover>
                  <PopoverTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="More options"
                        // Above the stretched link, so it can be clicked.
                        className="relative z-10"
                      />
                    }
                  >
                    <EllipsisVertical />
                  </PopoverTrigger>
                  <PopoverContent align="end" className="w-52 p-1">
                    <Button
                      variant="ghost"
                      className="justify-start"
                      onClick={() => remove(n.id)}
                    >
                      <Trash2 /> Remove notification
                    </Button>
                  </PopoverContent>
                </Popover>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
