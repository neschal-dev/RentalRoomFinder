"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import { createApi } from "@/lib/api";
import { INBOX_POLL_MS, type InboxRow } from "@/lib/chat";
import { DEMO } from "@/lib/demo";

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

// The person's conversations, newest first, checked now and every 15 seconds.
// rows is null until the first answer arrives.
export function useInbox() {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const [rows, setRows] = useState<InboxRow[] | null>(DEMO ? DEMO_INBOX : null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (DEMO || !isLoaded || !isSignedIn) return;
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
  }, [isLoaded, isSignedIn, getToken]);

  return { rows, error };
}
