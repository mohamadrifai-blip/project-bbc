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

function describe(stage: Stage, stations: readonly string[], next?: NextStep | null) {
  if (stage.state === "off") return stations === STAGES ? "Cancelled, not on the purchase line" : `Cancelled at ${stations[stage.index] ?? "an earlier stage"}`;
  const where = stage.state === "complete" ? "Completed" : `Stage ${stage.index + 1} of ${stations.length}: ${stations[stage.index]}${stage.state === "failed" ? ", stopped" : ""}`;
  return next ? `${where}. Next: ${next.action.toLowerCase()}, ${next.owner}.` : `${where}.`;
}

/**
 * The stations of a line: done, current, to do (docs/design/03_DESIGN_SYSTEM.md §6). By default the
 * eight stations of the purchase line; Technology Development passes its own stages.
 * The whole line is one image whose aria-label says where the record is. Station names are drawn
 * with CSS (data-label), so the record's status badge stays the only text of that status on the page.
 */
export function StageLine({
  stage,
  next,
  variant = "compact",
  stations = STAGES,
}: {
  stage: Stage;
  next?: NextStep | null;
  variant?: "compact" | "full";
  stations?: readonly string[];
}) {
  if (stage.state === "off") return <span className="text-table text-muted-foreground">{stations === STAGES ? "Cancelled" : describe(stage, stations)}</span>;
  if (variant === "full") {
    // A long line (Technology Development has ten stations) needs a wide screen for its names.
    const wide = stations.length > 8;
    return (
      <div role="img" aria-label={describe(stage, stations, next)}>
        <p className={cn("text-sm text-muted-foreground", wide ? "xl:hidden" : "lg:hidden")} aria-hidden>
          {stage.state === "complete" ? "Completed" : `Stage ${stage.index + 1} of ${stations.length} · ${stations[stage.index]}`}
        </p>
        <ol className={cn("hidden", wide ? "xl:grid" : "lg:grid")} style={{ gridTemplateColumns: `repeat(${stations.length}, minmax(0, 1fr))` }} aria-hidden>
          {stations.map((name, i) => {
            const done = stage.state === "complete" || i < stage.index;
            const current = stage.state !== "complete" && i === stage.index;
            return (
              <li key={name} className="relative pt-5 text-xs text-muted-foreground">
                {i < stations.length - 1 && (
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
                  className={cn("block truncate pr-2 after:content-[attr(data-label)]", current && "font-semibold text-foreground", current && stage.state === "failed" && "text-tone-danger-fg")}
                />
              </li>
            );
          })}
        </ol>
      </div>
    );
  }
  return (
    <span role="img" aria-label={describe(stage, stations, next)} className="inline-flex items-center gap-2.5">
      <span className="inline-flex items-center gap-[5px]" aria-hidden>
        {stations.map((name, i) => (
          <span key={name} className={dotClass(i, stage)} />
        ))}
      </span>
      <span
        data-label={stations === STAGES ? stageLabel(stage) : stage.state === "complete" ? "Completed" : stations[stage.index]}
        className={cn("text-table text-muted-foreground after:content-[attr(data-label)]", stage.state === "failed" && "text-tone-danger-fg")}
        aria-hidden
      />
    </span>
  );
}
