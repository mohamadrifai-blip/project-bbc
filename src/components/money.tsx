import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

type Amount = number | string | null | undefined;

/**
 * Subtotal, components and a double-ruled total. Components that are all zero collapse
 * into one sentence instead of an arithmetic string (audit #9).
 */
export function RuledTotals({
  currency,
  subtotal,
  components,
  total,
}: {
  currency: string;
  subtotal: Amount;
  components: { label: string; amount: Amount; sign?: "−" | "+" }[];
  total: Amount;
}) {
  const nonZero = components.filter((c) => Number(c.amount ?? 0) !== 0);
  return (
    <div className="ml-auto grid w-full max-w-sm gap-1 text-sm tabular">
      <Row label="Lines" value={formatMoney(subtotal)} />
      {nonZero.length === 0 ? (
        <p className="text-right text-xs text-muted-foreground">No discount, tax, shipping or other costs.</p>
      ) : (
        nonZero.map((c) => <Row key={c.label} label={c.label} value={`${c.sign ?? "+"} ${formatMoney(c.amount)}`} muted />)
      )}
      <div className="mt-1 flex items-baseline justify-between border-t-[3px] border-double border-foreground pt-2">
        <span className="font-medium">Total</span>
        <span className="text-base font-semibold">{formatMoney(total, currency)}</span>
      </div>
    </div>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between", muted && "text-muted-foreground")}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
