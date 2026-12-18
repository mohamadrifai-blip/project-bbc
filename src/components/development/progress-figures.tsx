import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A thin done-of-total meter; decorative, the fraction beside it carries the information. */
export function Meter({ done, total, className }: { done: number; total: number; className?: string }) {
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  return (
    <span aria-hidden className={cn("block h-1 overflow-hidden rounded-full bg-muted", className)}>
      <span className="block h-full rounded-full bg-stage-done" style={{ width: `${pct}%` }} />
    </span>
  );
}

function Figure({ done, total, noun, empty, href, children }: { done: number; total: number; noun: string; empty: string; href: string; children?: ReactNode }) {
  if (total === 0) {
    return (
      <div className="grid content-start gap-1.5">
        <p className="text-sm text-muted-foreground">{empty}</p>
        <Link href={href} className="text-sm font-medium text-primary hover:underline">Open</Link>
      </div>
    );
  }
  return (
    <div className="grid content-start gap-1.5">
      <Link href={href} className="group">
        <span className="tabular text-lg font-semibold group-hover:underline">{done} of {total}</span>{" "}
        <span className="text-sm text-muted-foreground">{noun}</span>
      </Link>
      <Meter done={done} total={total} />
      {children && <p className="text-xs text-muted-foreground">{children}</p>}
    </div>
  );
}

export type ProgressRow = {
  milestones_done: number | null;
  milestones_planned: number | null;
  milestone_weight_done: number | null;
  milestone_weight_planned: number | null;
  tasks_done: number | null;
  tasks_total: number | null;
  tasks_blocked: number | null;
  mandatory_passed: number | null;
  mandatory_total: number | null;
  mandatory_failing: number | null;
  mandatory_partial: number | null;
  mandatory_not_tested: number | null;
};

/** Three separate figures, never one blended percentage (02_SYSTEM_DESIGN.md §4). */
export function ProgressFigures({ p, base }: { p: ProgressRow | null; base: string }) {
  const n = (v: number | null | undefined) => Number(v ?? 0);
  const weighted = n(p?.milestone_weight_planned) !== n(p?.milestones_planned) && n(p?.milestone_weight_planned) > 0;
  const criteriaNotes = [
    n(p?.mandatory_failing) && <span key="f" className="text-tone-danger-fg">{n(p?.mandatory_failing)} failing</span>,
    n(p?.mandatory_partial) && <span key="p">{n(p?.mandatory_partial)} partial</span>,
    n(p?.mandatory_not_tested) && <span key="n">{n(p?.mandatory_not_tested)} not tested</span>,
  ].filter(Boolean);
  return (
    <div className="grid gap-6 md:grid-cols-3">
      <Figure done={n(p?.milestones_done)} total={n(p?.milestones_planned)} noun="milestones" empty="No milestones yet." href={`${base}/timeline`}>
        {weighted && `${Math.round((100 * n(p?.milestone_weight_done)) / n(p?.milestone_weight_planned))} % by weight`}
      </Figure>
      <Figure done={n(p?.tasks_done)} total={n(p?.tasks_total)} noun="tasks" empty="No tasks yet." href={`${base}/tasks`}>
        {n(p?.tasks_blocked) > 0 && <span className="text-tone-danger-fg">{n(p?.tasks_blocked)} blocked</span>}
      </Figure>
      <Figure done={n(p?.mandatory_passed)} total={n(p?.mandatory_total)} noun="required criteria passed" empty="No required criteria yet." href={`${base}/criteria`}>
        {criteriaNotes.length > 0 && criteriaNotes.flatMap((x, i) => (i ? [" · ", x] : [x]))}
      </Figure>
    </div>
  );
}
