"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import { createApi, type MeResponse } from "@/lib/api";
import { DEMO } from "@/lib/demo";

// Who is signed in, from our own server (the role lives in our database, not in Clerk).
// null = not known yet or not signed in. Demo mode pretends to be an admin so the admin pages
// can be previewed.
export function useMe(): MeResponse | null {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const [me, setMe] = useState<MeResponse | null>(
    DEMO
      ? { id: "demo", role: "admin", phoneVerified: true, freePostUsed: false }
      : null,
  );

  useEffect(() => {
    if (DEMO || !isLoaded || !isSignedIn) return;
    let stopped = false;
    createApi(getToken)
      .get<MeResponse>("/me")
      .then((r) => !stopped && setMe(r.data))
      .catch(() => {});
    return () => {
      stopped = true;
    };
  }, [isLoaded, isSignedIn, getToken]);

  return me;
}
