import Link from "next/link";
import { Meter } from "@/components/development/progress-figures";
import { cn } from "@/lib/utils";

/** Labelled numbers in one ruled row: not tiles, no icons, no trends (§5.10). A figure with a link opens the list behind it. */
export function FigureRow({ figures }: { figures: { label: string; value: number | string; href?: string; tone?: "warning" | "danger" }[] }) {
  return (
    <dl className="grid grid-cols-2 overflow-hidden border-t sm:grid-cols-4 xl:grid-flow-col xl:auto-cols-fr xl:grid-cols-none">
      {figures.map((f) => {
        const cls = cn(
          "tabular text-2xl font-semibold",
          typeof f.value === "number" && f.value > 0 && f.tone === "danger" && "text-tone-danger-fg",
          typeof f.value === "number" && f.value > 0 && f.tone === "warning" && "text-tone-warning-fg",
        );
        return (
          <div key={f.label} className="flex flex-col-reverse px-4 py-3 shadow-[inset_-1px_0_0_var(--border),inset_0_-1px_0_var(--border)]">
            <dt className="text-xs text-muted-foreground">{f.label}</dt>
            <dd>{f.href ? <Link href={f.href} className={cn(cls, "hover:underline")}>{f.value}</Link> : <span className={cls}>{f.value}</span>}</dd>
          </div>
        );
      })}
    </dl>
  );
}

/** Milestones done against planned, one row per initiative, the ones behind first (§5.11). */
export function CompletionBars({ rows }: { rows: { code: string; name: string; href: string; done: number; planned: number }[] }) {
  if (!rows.length) return <p className="py-2 text-sm text-muted-foreground">No active initiatives with milestones.</p>;
  return (
    <ul className="divide-y text-sm">
      {rows.map((r) => (
        <li key={r.href} className="grid grid-cols-[minmax(0,1fr)_7.5rem_4.5rem] items-center gap-3 py-2">
          <Link href={r.href} className="min-w-0 truncate hover:underline">
            <span className="mr-1.5 font-mono text-xs text-muted-foreground">{r.code}</span>
            {r.name}
          </Link>
          <Meter done={r.done} total={r.planned} />
          <span className="tabular text-right text-xs text-muted-foreground">{r.done} of {r.planned}</span>
        </li>
      ))}
    </ul>
  );
}
