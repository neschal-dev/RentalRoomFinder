"use client";

import { useMemo, useState } from "react";
import { Show, SignInButton, useAuth } from "@clerk/nextjs";
import { Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal as Dialog } from "@/components/ui/modal";
import { createApi } from "@/lib/api";
import { REPORT_REASON_LABELS } from "@/lib/admin";
import { DEMO } from "@/lib/demo";
import { errorLines } from "@/lib/listings";
import { cn } from "@/lib/utils";

// "Report this listing": the visitor picks a reason. Enough reports from different people hide the
// listing until an admin has looked at it.
export function ReportButton({ listingId }: { listingId: string }) {
  const { getToken } = useAuth();
  const api = useMemo(() => createApi(getToken), [getToken]);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);

  async function send() {
    setSending(true);
    setMessage("");
    try {
      if (!DEMO) await api.post(`/listings/${listingId}/report`, { reason });
      setDone(true);
    } catch (e) {
      const status = (e as { response?: { status?: number } }).response?.status;
      if (status === 409)
        setDone(true); // already reported: nothing more to do
      else setMessage(errorLines(e)[0] ?? "Could not send the report.");
    } finally {
      setSending(false);
    }
  }

  function close() {
    setOpen(false);
    setReason("");
    setMessage("");
    setDone(false);
  }

  const trigger = (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
    >
      <Flag className="size-3.5" aria-hidden="true" /> Report this listing
    </button>
  );

  return (
    <>
      {DEMO ? (
        trigger
      ) : (
        <>
          <Show when="signed-in">{trigger}</Show>
          <Show when="signed-out">
            <SignInButton mode="redirect">
              <button
                type="button"
                className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
              >
                <Flag className="size-3.5" aria-hidden="true" /> Report this
                listing
              </button>
            </SignInButton>
          </Show>
        </>
      )}

      <Dialog open={open} onClose={close} title="Report this listing">
        {done ? (
          <>
            <p className="text-sm text-muted-foreground">
              Thank you. If several people report a listing, an admin reviews
              it.
            </p>
            <Button className="w-full" onClick={close}>
              Close
            </Button>
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              What is wrong with it?
            </p>
            <div role="radiogroup" aria-label="Reason" className="space-y-2">
              {Object.entries(REPORT_REASON_LABELS).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={reason === value}
                  onClick={() => setReason(value)}
                  className={cn(
                    "flex w-full cursor-pointer items-center rounded-xl border px-4 py-3 text-left text-sm font-medium",
                    reason === value
                      ? "border-foreground bg-muted"
                      : "border-border hover:bg-muted",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            {message && (
              <p role="alert" className="text-sm text-danger">
                {message}
              </p>
            )}
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={close}>
                Cancel
              </Button>
              <Button
                className="flex-1"
                disabled={!reason || sending}
                onClick={send}
              >
                {sending ? "Sending…" : "Send report"}
              </Button>
            </div>
          </>
        )}
      </Dialog>
    </>
  );
}
