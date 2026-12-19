import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";

const control =
  "w-full rounded-xl border border-border bg-card px-3.5 text-sm transition-colors placeholder:text-muted-foreground/70 hover:border-foreground/30 focus:border-foreground disabled:opacity-50";

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(control, "h-11", className)} {...props} />;
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(control, "py-3", className)} {...props} />;
}

// A native dropdown. It keeps the phone's own picker, which is the best one on mobile.
export function Select({
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(control, "h-11", className)} {...props} />;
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
