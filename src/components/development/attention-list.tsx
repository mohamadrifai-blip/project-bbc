import Link from "next/link";
import { Status } from "@/components/status";
import { ageWords, type AttentionItem } from "@/lib/development";
import { ATTENTION } from "@/lib/status";

/** "Needs attention": the tone word first, then the problem, its age and its owner (03_COMPONENT_SPECIFICATION.md §5.3). */
export function AttentionList({ items, today, limit = 10, emptyText, showAllHref, withInitiative = false }: {
  items: AttentionItem[];
  today: string;
  limit?: number;
  emptyText: string;
  showAllHref?: string;
  withInitiative?: boolean;
}) {
  if (!items.length) return <p className="py-2 text-sm text-muted-foreground">{emptyText}</p>;
  return (
    <div className="grid gap-2">
      <ul className="divide-y text-sm">
        {items.slice(0, limit).map((a, i) => (
          <li key={`${a.href}-${i}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
            <Status map={ATTENTION} value={a.kind} />
            <span className="min-w-0 flex-1">
              <Link href={a.href} className="font-medium hover:underline">{a.problem}</Link>
              {withInitiative && a.initiative && (
                <span className="block text-xs text-muted-foreground">
                  <span className="font-mono">{a.initiative.code}</span> · {a.initiative.title}
                </span>
              )}
            </span>
            <span className="tabular text-xs text-muted-foreground">{ageWords(a.since, today)}</span>
            {a.owner && <span className="text-xs text-muted-foreground">{a.owner}</span>}
          </li>
        ))}
      </ul>
      {items.length > limit && showAllHref && (
        <Link href={showAllHref} className="text-sm font-medium text-primary hover:underline">Show all {items.length}</Link>
      )}
    </div>
  );
}
