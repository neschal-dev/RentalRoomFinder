import { TrendingDown, TrendingUp, Equal, Info } from "lucide-react";
import { formatPrice, type FairPriceLabel } from "@/lib/listings";
import { cn } from "@/lib/utils";

// Words and colours for each result. "not_enough_data" has no badge: showing nothing is better
// than a vague label on every new listing.
const LABELS = {
  below: {
    short: "Below market",
    headline: "Priced below similar places",
    tone: "bg-success-soft text-success",
    icon: TrendingDown,
  },
  fair: {
    short: "Fair price",
    headline: "A fair price",
    tone: "bg-muted text-foreground",
    icon: Equal,
  },
  above: {
    short: "Above market",
    headline: "Priced above similar places",
    tone: "bg-warning-soft text-warning",
    icon: TrendingUp,
  },
} as const;

type Props = {
  label: FairPriceLabel | null;
  benchmarkPrice: number | null;
  comparableCount: number;
  rentPrice: number;
};

// The small pill on the corner of a card's photo. It sits on a white background so it stays
// readable on any picture, and only the icon and text carry the colour.
const PHOTO_TONE = {
  below: "text-success",
  fair: "text-neutral-900",
  above: "text-warning",
} as const;

export function FairPriceBadge({ label }: { label: FairPriceLabel | null }) {
  if (!label || label === "not_enough_data") return null;
  const { short, icon: Icon } = LABELS[label];
  return (
    <span
      className={cn(
        "absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-bold shadow-sm",
        PHOTO_TONE[label],
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {short}
    </span>
  );
}

// The box on the detail page: the verdict, what similar places ask, and a bar that shows
// where this rent sits between 70% and 130% of that.
export function FairPricePanel({
  label,
  benchmarkPrice,
  comparableCount,
  rentPrice,
}: Props) {
  if (!label) return null;

  if (label === "not_enough_data" || benchmarkPrice === null) {
    return (
      <div className="flex gap-2 rounded-xl bg-muted p-4 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          Not enough similar places nearby to judge this price yet. It will
          appear as more are listed.
        </p>
      </div>
    );
  }

  const { headline, tone, icon: Icon } = LABELS[label];
  const percent = Math.round((rentPrice / benchmarkPrice - 1) * 100);
  // Where the dot sits on the bar: 0% is "30% below", 100% is "30% above", the middle is equal.
  const position = Math.min(
    100,
    Math.max(0, ((rentPrice / benchmarkPrice - 0.7) / 0.6) * 100),
  );

  return (
    <div className="space-y-3 rounded-xl border border-border p-4">
      <p className="flex items-center gap-2 text-sm font-bold">
        <span
          className={cn(
            "flex size-7 items-center justify-center rounded-full",
            tone,
          )}
        >
          <Icon className="size-4" aria-hidden="true" />
        </span>
        {headline}
      </p>
      <div
        className="relative h-1.5 rounded-full bg-muted"
        role="img"
        aria-label={`This rent is ${Math.abs(percent)}% ${percent < 0 ? "below" : "above"} the usual`}
      >
        {/* The middle band is the "fair" range, 85% to 115%. */}
        <div className="absolute inset-y-0 left-[25%] w-[50%] rounded-full bg-border" />
        <div
          className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground shadow"
          style={{ left: `${position}%` }}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        Similar places nearby ask about{" "}
        <span className="font-semibold text-foreground">
          {formatPrice(benchmarkPrice)}
        </span>{" "}
        a month. This one is{" "}
        {percent === 0
          ? "about the same"
          : `${Math.abs(percent)}% ${percent < 0 ? "less" : "more"}`}
        .
      </p>
      <p className="text-xs text-muted-foreground">
        Based on the {comparableCount} most similar listings (same type, nearby,
        alike in bedrooms, size and furnishing).
      </p>
    </div>
  );
}
