import { STAGES, stageLabel, type NextStep, type Stage } from "@/lib/stage";
import { cn } from "@/lib/utils";

function dotClass(i: number, stage: Stage) {
  const done = stage.state === "complete" || i < stage.index;
  const current = stage.state !== "complete" && i === stage.index;
  return cn(
    "state-transition relative size-[7px] shrink-0 rounded-full border-[1.5px] bg-background",
    done ? "border-stage-done bg-stage-done" : "border-stage-todo",
    current && stage.state === "active" && "border-stage-done ring-[3px] ring-stage-current-halo",
    current && stage.state === "failed" && "border-tone-danger-fg ring-[3px] ring-tone-danger-bg",
  );
}

function describe(stage: Stage, next?: NextStep | null) {
  if (stage.state === "off") return "Cancelled, not on the purchase line";
  const where = stage.state === "complete" ? "Completed" : `Stage ${stage.index + 1} of ${STAGES.length}: ${STAGES[stage.index]}${stage.state === "failed" ? ", stopped" : ""}`;
  return next ? `${where}. Next: ${next.action.toLowerCase()}, ${next.owner}.` : `${where}.`;
}

/**
 * Eight stations of the purchase line: done, current, to do (docs/design/03_DESIGN_SYSTEM.md §6).
 * The whole line is one image whose aria-label says where the record is. Station names are drawn
 * with CSS (data-label), so the record's status badge stays the only text of that status on the page.
 */
export function StageLine({ stage, next, variant = "compact" }: { stage: Stage; next?: NextStep | null; variant?: "compact" | "full" }) {
  if (stage.state === "off") return <span className="text-table text-muted-foreground">Cancelled</span>;
  if (variant === "full") {
    return (
      <div role="img" aria-label={describe(stage, next)}>
        <p className="text-sm text-muted-foreground lg:hidden" aria-hidden>
          {stage.state === "complete" ? "Completed" : `Stage ${stage.index + 1} of ${STAGES.length} · ${STAGES[stage.index]}`}
        </p>
        <ol className="hidden grid-cols-8 lg:grid" aria-hidden>
          {STAGES.map((name, i) => {
            const done = stage.state === "complete" || i < stage.index;
            const current = stage.state !== "complete" && i === stage.index;
            return (
              <li key={name} className="relative pt-5 text-xs text-muted-foreground">
                {i < STAGES.length - 1 && (
                  <span className={cn("state-transition absolute top-[7px] right-0 left-3 h-0.5", done ? "bg-stage-done" : "bg-border")} />
                )}
                <span
                  className={cn(
                    "state-transition absolute top-0.5 left-0 size-3 rounded-full border-2 bg-background",
                    done ? "border-stage-done bg-stage-done" : "border-stage-todo",
                    current && stage.state === "active" && "border-stage-done ring-4 ring-stage-current-halo",
                    current && stage.state === "failed" && "border-tone-danger-fg ring-4 ring-tone-danger-bg",
                  )}
                />
                <span
                  data-label={name}
                  className={cn("after:content-[attr(data-label)]", current && "font-semibold text-foreground", current && stage.state === "failed" && "text-tone-danger-fg")}
                />
              </li>
            );
          })}
        </ol>
      </div>
    );
  }
  return (
    <span role="img" aria-label={describe(stage, next)} className="inline-flex items-center gap-2.5">
      <span className="inline-flex items-center gap-[5px]" aria-hidden>
        {STAGES.map((name, i) => (
          <span key={name} className={dotClass(i, stage)} />
        ))}
      </span>
      <span
        data-label={stageLabel(stage)}
        className={cn("text-table text-muted-foreground after:content-[attr(data-label)]", stage.state === "failed" && "text-tone-danger-fg")}
        aria-hidden
      />
    </span>
  );
}
