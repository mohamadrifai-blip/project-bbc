import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { ResultsLink } from "@/components/pending-navigation";
import { cn } from "@/lib/utils";

export const PAGE_SIZE = 50;

/** "x–y of N" and page links; keeps every other search parameter (audit #7: no silent truncation). */
export function Pagination({
  page,
  total,
  pageSize = PAGE_SIZE,
  path,
  searchParams,
}: {
  page: number;
  total: number;
  pageSize?: number;
  path: string;
  searchParams: Record<string, string>;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const href = (p: number) => {
    const sp = new URLSearchParams({ ...searchParams, page: String(p) });
    if (p === 1) sp.delete("page");
    const qs = sp.toString();
    return qs ? `${path}?${qs}` : path;
  };
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-4 border-t px-3 py-2.5 text-xs text-muted-foreground">
      <span className="tabular">{from}–{to} of {total}</span>
      {pages > 1 && (
        <span className="flex items-center gap-1">
          <PageLink href={href(page - 1)} disabled={page <= 1} label="Previous page"><ChevronLeft className="size-4" /></PageLink>
          <span className="tabular px-2">Page {page} of {pages}</span>
          <PageLink href={href(page + 1)} disabled={page >= pages} label="Next page"><ChevronRight className="size-4" /></PageLink>
        </span>
      )}
    </nav>
  );
}

function PageLink({ href, disabled, label, children }: { href: string; disabled: boolean; label: string; children: ReactNode }) {
  const cls = "inline-flex size-8 items-center justify-center rounded-md border text-sm";
  return disabled ? (
    <span aria-disabled className={cn(cls, "opacity-40")} aria-label={label}>{children}</span>
  ) : (
    <ResultsLink href={href} aria-label={label} className={cn(cls, "pressable hover:bg-accent")}>{children}</ResultsLink>
  );
}

/** Reads ?page= safely. */
export function pageParam(value: string | string[] | undefined): number {
  const n = Number(typeof value === "string" ? value : 1);
  return Number.isInteger(n) && n > 0 ? n : 1;
}
