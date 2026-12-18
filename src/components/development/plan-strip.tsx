import { cn } from "@/lib/utils";

const t = (d: string) => Date.parse(`${d.slice(0, 10)}T00:00:00Z`);

/**
 * A milestone's planned span within the initiative's date range (§5.5). Decorative: aria-hidden and
 * hidden under lg, because the dates and the slip have their own columns. No client code.
 */
export function PlanStrip({ range, start, end, baselineEnd, actualEnd, today, state }: {
  range: { start: string; end: string };
  start: string | null;
  end: string | null;
  baselineEnd: string | null;
  actualEnd: string | null;
  today: string;
  state: "done" | "in_progress" | "not_started" | "skipped" | "overdue";
}) {
  const r0 = t(range.start);
  const span = Math.max(1, t(range.end) - r0);
  const pos = (d: string) => `${Math.min(100, Math.max(0, ((t(d) - r0) / span) * 100))}%`;
  const s = start ?? end;
  return (
    <span aria-hidden className="relative hidden h-4 w-full min-w-40 lg:block">
      <span className="absolute inset-x-0 top-1/2 h-px bg-border" />
      {s && end && (
        <span
          className={cn(
            "absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full",
            state === "done" && "bg-stage-done",
            state === "in_progress" && "bg-primary/40",
            state === "not_started" && "border border-stage-todo bg-background",
            state === "skipped" && "border border-dashed border-stage-todo",
            state === "overdue" && "bg-tone-danger-fg",
          )}
          style={{ left: pos(s), width: `max(4px, calc(${pos(end)} - ${pos(s)}))` }}
        />
      )}
      {baselineEnd && baselineEnd !== end && <span className="absolute top-0.5 h-2.5 w-px bg-muted-foreground" style={{ left: pos(baselineEnd) }} />}
      {actualEnd && <span className="absolute top-1/2 size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground" style={{ left: pos(actualEnd) }} />}
      {t(today) >= r0 && t(today) <= r0 + span && <span className="absolute inset-y-0 w-px bg-primary" style={{ left: pos(today) }} />}
    </span>
  );
}
