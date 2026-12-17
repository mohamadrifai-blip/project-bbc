import { cn } from "@/lib/utils";

/** A paper decision recorded here: the word and the date it was signed (docs/design/03_DESIGN_SYSTEM.md §6). */
export function DecisionStamp({ decision, date }: { decision: "approved" | "rejected"; date: string }) {
  const signed = decision === "approved";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 flex-col items-center rounded-sm border-[1.5px] px-2 py-0.5 leading-tight",
        signed ? "border-tone-success-fg text-tone-success-fg" : "border-tone-danger-fg text-tone-danger-fg",
      )}
    >
      <span className="text-[11px] font-semibold tracking-[0.12em] uppercase">{signed ? "Signed" : "Rejected"}</span>
      <span className="font-mono text-[10px]">{date}</span>
    </span>
  );
}
