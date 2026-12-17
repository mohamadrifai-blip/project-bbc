import { formatQuantity } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * On hand against the minimum (docs/design/03_DESIGN_SYSTEM.md §StockMeter): a bar scaled to twice
 * the minimum with a tick at the minimum, and the figures beside it so colour is never the only cue.
 * Without a minimum there is nothing to measure against, so only a dash shows.
 */
export function StockMeter({ onHand, minimum, low }: { onHand: number; minimum: number | null; low?: boolean }) {
  if (minimum == null || minimum <= 0) return <span className="text-muted-foreground">—</span>;
  const scale = minimum * 2;
  const fill = Math.max(0, Math.min(1, onHand / scale));
  const below = low ?? onHand < minimum;
  return (
    <span className="inline-flex items-center justify-end gap-2">
      <span
        role="img"
        aria-label={`${formatQuantity(onHand)} on hand, minimum ${formatQuantity(minimum)}${below ? ", below minimum" : ""}`}
        className="relative h-1.5 w-16 overflow-hidden rounded-full bg-muted"
      >
        <span className={cn("absolute inset-y-0 left-0 rounded-full", below ? "bg-tone-warning-fg" : "bg-foreground/70")} style={{ width: `${fill * 100}%` }} />
        <span aria-hidden className="absolute inset-y-0 left-1/2 w-[1.5px] bg-foreground" />
      </span>
      <span className="tabular">
        {formatQuantity(onHand)} / {formatQuantity(minimum)}
      </span>
    </span>
  );
}
