import { cn } from "@/lib/utils";

const WORDS = {
  approved: "Signed",
  rejected: "Rejected",
  accepted: "Accepted",
  accepted_with_conditions: "Accepted*",
} as const;

/**
 * A decision recorded here: the word and the date it was made (docs/design/03_DESIGN_SYSTEM.md §6).
 * "Accepted*" is an acceptance with conditions; the conditions are written beside the stamp.
 */
export function DecisionStamp({ decision, date }: { decision: keyof typeof WORDS; date: string }) {
  const positive = decision !== "rejected";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 flex-col items-center rounded-sm border-[1.5px] px-2 py-0.5 leading-tight",
        positive ? "border-tone-success-fg text-tone-success-fg" : "border-tone-danger-fg text-tone-danger-fg",
      )}
    >
      <span className="text-[11px] font-semibold tracking-[0.12em] uppercase">{WORDS[decision]}</span>
      <span className="font-mono text-[10px]">{date}</span>
    </span>
  );
}
