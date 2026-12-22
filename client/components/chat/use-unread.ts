"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import { createApi } from "@/lib/api";
import { DEMO } from "@/lib/demo";

// Sent by a page after it marks things as read, so the sidebar's number updates at once.
export const READ_EVENT = "findmeaplace:read";

// How many things are waiting for the signed-in person, from an address that answers
// { unread: number }. Checked now and every 20 seconds. If the check fails the number simply
// stays as it was: a missing badge is not worth an error.
export function useUnread(
  path = "/conversations/unread-count",
  demo = 2,
): number {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const [unread, setUnread] = useState(DEMO ? demo : 0);

  useEffect(() => {
    if (DEMO || !isLoaded || !isSignedIn) return;
    const api = createApi(getToken);
    let stopped = false;

    const check = () =>
      api
        .get<{ unread: number }>(path)
        .then((r) => !stopped && setUnread(r.data.unread))
        .catch(() => {});

    check();
    const timer = setInterval(check, 20000);
    window.addEventListener(READ_EVENT, check);
    return () => {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener(READ_EVENT, check);
    };
  }, [path, isLoaded, isSignedIn, getToken]);

  return unread;
}
