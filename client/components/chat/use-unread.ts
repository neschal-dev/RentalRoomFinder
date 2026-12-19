"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import { createApi } from "@/lib/api";
import { DEMO } from "@/lib/demo";

// How many messages are waiting for the signed-in person. Checked now and every 20 seconds.
// If the check fails the number simply stays as it was: a missing badge is not worth an error.
export function useUnread(): number {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const [unread, setUnread] = useState(DEMO ? 2 : 0);

  useEffect(() => {
    if (DEMO || !isLoaded || !isSignedIn) return;
    const api = createApi(getToken);
    let stopped = false;

    const check = () =>
      api
        .get<{ unread: number }>("/conversations/unread-count")
        .then((r) => !stopped && setUnread(r.data.unread))
        .catch(() => {});

    check();
    const timer = setInterval(check, 20000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [isLoaded, isSignedIn, getToken]);

  return unread;
}
