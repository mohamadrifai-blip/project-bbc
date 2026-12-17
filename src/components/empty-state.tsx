import Link from "next/link";
import type { ReactNode } from "react";
import { TableCell, TableRow } from "@/components/ui/table";

/** One sentence saying what is missing, and the action that fills it. */
export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 py-6 text-sm text-muted-foreground">
      <p>{children}</p>
      {action}
    </div>
  );
}

/** The same empty state, as the only row of a table that keeps its headers. */
export function EmptyRow({ colSpan, children, action }: { colSpan: number; children: ReactNode; action?: ReactNode }) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={colSpan} className="whitespace-normal">
        <EmptyState action={action}>{children}</EmptyState>
      </TableCell>
    </TableRow>
  );
}

/**
 * An empty list. Filtered, it says nothing matches and offers the unfiltered list;
 * unfiltered, it says there is nothing yet.
 */
export function EmptyListRow({ colSpan, noun, filtered, path }: { colSpan: number; noun: string; filtered: boolean; path: string }) {
  return (
    <EmptyRow
      colSpan={colSpan}
      action={filtered ? <Link href={path} className="font-medium text-primary hover:underline">Show all</Link> : undefined}
    >
      {filtered ? `Nothing matches these filters.` : `No ${noun} yet.`}
    </EmptyRow>
  );
}
