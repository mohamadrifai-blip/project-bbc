import type { NextStep as Step } from "@/lib/stage";
import { cn } from "@/lib/utils";

/** What happens next and who does it; "You" when it is the viewer's step. */
export function NextStep({ step, mine }: { step: Step | null; mine?: boolean }) {
  if (!step) return <span className="text-muted-foreground">Done</span>;
  return (
    <span className="inline-grid leading-tight">
      <span className="inline-flex items-center gap-1.5 font-medium">
        <span aria-hidden className={cn("size-1.5 rounded-full", mine ? "bg-primary" : "bg-muted-foreground")} />
        {step.action}
      </span>
      <span className={cn("pl-3 text-xs", mine ? "font-medium text-primary" : "text-muted-foreground")}>{mine ? "You" : step.owner}</span>
    </span>
  );
}

/** The one-sentence version for detail pages. */
export function NextSentence({ step, mine }: { step: Step | null; mine?: boolean }) {
  if (!step) return null;
  return (
    <p className="text-sm">
      <span className="font-semibold">Next:</span> {step.action}
      <span className="text-muted-foreground"> · {mine ? "your step" : step.owner}</span>
    </p>
  );
}
