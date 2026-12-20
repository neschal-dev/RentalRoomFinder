"use client";

import { Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Switch as BaseSwitch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

// Form controls drawn by us, to replace the browser's plain dropdowns and number boxes.
// They hold no state: the parent passes `value` and `onChange`.

type Option = { value: string; label: string; icon?: ReactNode };

// A row of pills where exactly one can be chosen. The chosen one turns black.
// Built on shadcn's ToggleGroup, which also gives arrow-key movement between the pills.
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
    <ToggleGroup
      aria-label={label}
      // The group treats an empty string as "nothing", so every value gets a prefix inside it.
      value={[`v:${value}`]}
      // Clicking the chosen pill again would clear the group; a choice always stays selected.
      onValueChange={(next) =>
        next.length > 0 && onChange(String(next[0]).slice(2))
      }
      variant="outline"
      className={cn("flex-wrap", className)}
    >
      {options.map((o) => (
        <ToggleGroupItem
          key={o.value}
          value={`v:${o.value}`}
          className="h-10 gap-2 rounded-full px-4 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground data-pressed:border-primary data-pressed:bg-primary data-pressed:text-primary-foreground [&_svg]:size-4"
        >
          {o.icon}
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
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
  return (
    <div
      role="group"
      aria-label={label}
      className="flex items-center justify-between gap-4"
    >
      <Button
        type="button"
        variant="outline"
        size="icon-lg"
        className="size-10 rounded-full"
        aria-label={`Fewer ${label}`}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Minus />
      </Button>
      <span
        className="min-w-12 text-center font-semibold tabular"
        aria-live="polite"
      >
        {value === 0 ? "Any" : `${value}+`}
      </span>
      <Button
        type="button"
        variant="outline"
        size="icon-lg"
        className="size-10 rounded-full"
        aria-label={`More ${label}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus />
      </Button>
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
    <InputGroup className="h-11 rounded-xl">
      <InputGroupAddon>
        <InputGroupText className="font-medium">Rs</InputGroupText>
      </InputGroupAddon>
      <InputGroupInput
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
        className="text-sm font-semibold tabular"
      />
    </InputGroup>
  );
}

// An on/off switch, for things like "Pets allowed". shadcn's Switch with its label.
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
    <label className="flex w-full cursor-pointer items-center justify-between gap-4 text-sm font-medium">
      {label}
      <BaseSwitch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}
