"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createApi } from "@/lib/api";
import { DEMO } from "@/lib/demo";
import { errorLines } from "@/lib/listings";

// Loads one admin list from the server and lets the page reload it after an action.
// In demo mode it shows `demo` instead, and actions only change nothing.
export function useAdminGet<T>(path: string, demo: T) {
  const { isLoaded, getToken } = useAuth();
  const api = useMemo(() => createApi(getToken), [getToken]);
  const [data, setData] = useState<T | null>(DEMO ? demo : null);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (DEMO || !isLoaded) return;
    let stopped = false;
    api
      .get<T>(path)
      .then((r) => {
        if (stopped) return;
        setData(r.data);
        setError("");
      })
      .catch(
        (e) => !stopped && setError(errorLines(e)[0] ?? "Could not load."),
      );
    return () => {
      stopped = true;
    };
  }, [api, isLoaded, path, tick]);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { data, error, reload, api };
}

// Runs an admin action (a POST), then calls `after`. Returns an error text for the dialog, or "".
export async function runAdmin(
  api: ReturnType<typeof createApi>,
  path: string,
  body: object,
  after: () => void,
): Promise<string> {
  if (DEMO) return "This is the demo: nothing was changed.";
  try {
    await api.post(path, body);
    after();
    return "";
  } catch (e) {
    return errorLines(e)[0] ?? "That did not work.";
  }
}
