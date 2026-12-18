import Link from "next/link";
import type { ReactNode } from "react";

export type FeedEvent = { key: string; at: string; sentence: ReactNode; actor?: string | null; initiative?: { code: string; href: string } };

const day = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" }).format(new Date(iso));
const month = (iso: string) => new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(iso));

/** History as dated sentences: a date column, the sentence, who. No dots or connecting lines (§5.4). */
export function EventFeed({ events, emptyText, groupBy = "none" }: { events: FeedEvent[]; emptyText: string; groupBy?: "none" | "month" }) {
  if (!events.length) return <p className="py-2 text-sm text-muted-foreground">{emptyText}</p>;
  const groups = groupBy === "month" ? Map.groupBy(events, (e) => month(e.at)) : new Map([["", events]]);
  return (
    <div className="grid gap-5">
      {[...groups].map(([label, list]) => (
        <div key={label} className="grid gap-1">
          {label && <h3 className="text-xs font-medium text-muted-foreground">{label}</h3>}
          <ul className="divide-y text-sm">
            {list.map((e) => (
              <li key={e.key} id={e.key} className="grid grid-cols-[4rem_minmax(0,1fr)] gap-x-3 py-2 sm:grid-cols-[4rem_minmax(0,1fr)_auto]">
                <span className="tabular pt-px text-xs text-muted-foreground">{day(e.at)}</span>
                <span className="min-w-0">
                  {e.initiative && (
                    <Link href={e.initiative.href} className="mr-1.5 font-mono text-xs text-primary hover:underline">{e.initiative.code}</Link>
                  )}
                  {e.sentence}
                </span>
                {e.actor && <span className="col-start-2 text-xs text-muted-foreground sm:col-start-3">{e.actor}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
