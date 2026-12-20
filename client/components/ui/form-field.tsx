import type { ReactNode, SelectHTMLAttributes } from "react";
import { Input as BaseInput } from "@/components/ui/input";
import { Textarea as BaseTextarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

// Form pieces used by the posting form and the dialogs. Input and Textarea are shadcn's,
// made a little taller so they are easy to tap on a phone.
export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <BaseInput className={cn("h-11 rounded-xl px-3.5", className)} {...props} />
  );
}

export function Textarea({
  className,
  ...props
}: React.ComponentProps<"textarea">) {
  return (
    <BaseTextarea
      className={cn("rounded-xl px-3.5 py-3", className)}
      {...props}
    />
  );
}

// A native dropdown. It keeps the phone's own picker, which is the best one on mobile.
export function Select({
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "h-11 w-full rounded-xl border border-input bg-transparent px-3.5 text-sm transition-colors outline-none hover:border-foreground/30 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

// A label above a control, with an optional hint underneath.
export function Field({
  label,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  hint?: string;
  error?: string; // shown in red under the control, in plain words
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cn("block space-y-1.5 text-sm font-medium", className)}>
      <span className="block">{label}</span>
      {children}
      {error ? (
        <span role="alert" className="block text-xs font-medium text-danger">
          {error}
        </span>
      ) : (
        hint && (
          <span className="block text-xs font-normal text-muted-foreground">
            {hint}
          </span>
        )
      )}
    </label>
  );
}
