"use client";

import { useEffect, useRef, type ReactNode } from "react";

// A small centred pop-up built on the browser's <dialog>: Escape and a click outside close it,
// and the page behind it cannot be used while it is open.
export function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/50"
    >
      {/* Built only while open, so the form always starts empty. */}
      {open && (
        <div className="space-y-4 p-6">
          <h2 className="text-lg font-bold">{title}</h2>
          {children}
        </div>
      )}
    </dialog>
  );
}
