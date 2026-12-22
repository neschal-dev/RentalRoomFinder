"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal as Dialog } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/form-field";
import { Spinner } from "@/components/ui/spinner";

// Asks the admin WHY before an action. The reason is saved in the log and shown to the owner.
export function ReasonDialog({
  open,
  title,
  hint,
  confirmLabel,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  hint: string;
  confirmLabel: string;
  onClose: () => void;
  // Returns an error text to show, or "" when it worked (the dialog then closes).
  onConfirm: (reason: string) => Promise<string>;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    const problem = await onConfirm(reason.trim());
    setBusy(false);
    if (problem) setError(problem);
    else close();
  }

  function close() {
    setReason("");
    setError("");
    onClose();
  }

  return (
    <Dialog open={open} onClose={close} title={title}>
      <p className="text-sm text-muted-foreground">{hint}</p>
      <Textarea
        rows={3}
        value={reason}
        maxLength={300}
        onChange={(e) => setReason(e.target.value)}
        aria-label="Reason"
        placeholder="Reason"
      />
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button variant="outline" className="flex-1" onClick={close}>
          Cancel
        </Button>
        <Button
          className="flex-1"
          disabled={busy || reason.trim().length < 3}
          onClick={confirm}
        >
          {busy && <Spinner />}
          {busy ? "Working…" : confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
