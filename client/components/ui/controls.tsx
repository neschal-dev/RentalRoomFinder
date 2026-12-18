"use client";

import { Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Form controls drawn by us, to replace the browser's plain dropdowns and number boxes.
// They hold no state: the parent passes `value` and `onChange`.

type Option = { value: string; label: string; icon?: ReactNode };

// A row of pills where exactly one can be chosen. The chosen one turns black.
//   <ChoiceChips label="Parking" value={p} onChange={setP} options={[{ value: "", label: "Any" }]} />
export function ChoiceChips({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string; // read out by screen readers
  value: string;
  onChange: (next: string) => void;
  options: Option[];
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("flex flex-wrap gap-2", className)}
    >
      {options.map((o) => {
        const chosen = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={chosen}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors [&_svg]:size-4",
              chosen
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card hover:border-foreground/40",
            )}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// A number with minus and plus buttons. 0 means "Any".
export function Stepper({
  label,
  value,
  onChange,
  min = 0,
  max = 20,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
}) {
  const button =
    "flex size-10 cursor-pointer items-center justify-center rounded-full border border-border bg-card transition-colors hover:border-foreground/40 disabled:cursor-not-allowed disabled:opacity-35";
  return (
    <div
      role="group"
      aria-label={label}
      className="flex items-center justify-between gap-4"
    >
      <button
        type="button"
        aria-label={`Fewer ${label}`}
        className={button}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Minus className="size-4" />
      </button>
      <span
        className="min-w-12 text-center font-semibold tabular"
        aria-live="polite"
      >
        {value === 0 ? "Any" : `${value}+`}
      </span>
      <button
        type="button"
        aria-label={`More ${label}`}
        className={button}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

// An amount of rent. It looks like "Rs 12,000" but the value kept is only digits ("12000").
export function MoneyInput({
  label,
  value,
  onChange,
  placeholder,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (digits: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  return (
    <label className="flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-3 focus-within:border-foreground">
      <span className="text-sm font-medium text-muted-foreground">Rs</span>
      <input
        data-bare
        aria-label={label}
        // Not type="number": that gives tiny arrows, accepts "e" and scrolls on the mouse wheel.
        type="text"
        inputMode="numeric"
        autoComplete="off"
        autoFocus={autoFocus}
        value={value === "" ? "" : Number(value).toLocaleString("en-IN")}
        placeholder={placeholder}
        onChange={(e) =>
          onChange(e.target.value.replace(/\D/g, "").slice(0, 8))
        }
        className="min-w-0 flex-1 bg-transparent text-sm font-semibold tabular outline-none focus-visible:outline-none placeholder:font-normal placeholder:text-muted-foreground/70"
      />
    </label>
  );
}

// An on/off switch, for things like "Pets allowed".
export function Switch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full cursor-pointer items-center justify-between gap-4 text-left text-sm font-medium"
    >
      {label}
      <span
        className={cn(
          "relative h-7 w-12 shrink-0 rounded-full transition-colors",
          checked ? "bg-primary" : "bg-border",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 size-6 rounded-full bg-card shadow transition-transform",
            checked ? "translate-x-5.5" : "translate-x-0.5",
          )}
        />
      </span>
    </button>
  );
}
