"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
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

const DONE: Record<string, string> = {
  hide: "Listing hidden",
  remove: "Listing removed",
  restore: "Listing restored",
  keep: "Listing kept live",
  ban: "Person suspended",
  unban: "Suspension lifted",
};

// Runs an admin action (a POST), shows a small message, then calls `after`.
// Returns an error text for the dialog, or "". Pass `inDialog` when the caller already shows
// that text itself, so the person does not see the error twice.
export async function runAdmin(
  api: ReturnType<typeof createApi>,
  path: string,
  body: object,
  after: () => void,
  inDialog = false,
): Promise<string> {
  if (DEMO) return "This is the demo: nothing was changed.";
  try {
    await api.post(path, body);
    toast.success(DONE[path.split("/").pop() ?? ""] ?? "Done");
    after();
    return "";
  } catch (e) {
    const message = errorLines(e)[0] ?? "That did not work.";
    if (!inDialog) toast.error(message);
    return message;
  }
}
