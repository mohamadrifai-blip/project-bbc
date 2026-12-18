import { cn } from "@/lib/utils";
import { VERDICT } from "@/lib/status";

const LETTER: Record<string, string> = { pass: "P", partial: "~", fail: "F", not_tested: "–" };
const TONE: Record<string, string> = {
  pass: "bg-tone-success-bg text-tone-success-fg",
  partial: "bg-tone-warning-bg text-tone-warning-fg",
  fail: "bg-tone-danger-bg text-tone-danger-fg",
  not_tested: "bg-tone-neutral-bg text-tone-neutral-fg",
};

/** The last results of one criterion, oldest first: a letter and a tone per session, named in a title (§5.7). */
export function VerdictTrail({ results }: { results: { verdict: string | null; label: string }[] }) {
  if (!results.length) return <span className="text-xs text-muted-foreground">Not tested yet</span>;
  return (
    <span className="inline-flex gap-1">
      {results.map((r, i) => {
        const text = r.verdict ? `${r.label}: ${VERDICT[r.verdict]?.label ?? r.verdict}` : `Not part of ${r.label}`;
        return (
          <span
            key={i}
            title={text}
            className={cn(
              "inline-flex size-[18px] items-center justify-center rounded-sm font-mono text-[11px] font-semibold",
              r.verdict ? TONE[r.verdict] : "border border-dashed border-border",
            )}
          >
            <span aria-hidden>{r.verdict ? LETTER[r.verdict] : ""}</span>
            <span className="sr-only">{text}</span>
          </span>
        );
      })}
    </span>
  );
}
