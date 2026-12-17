import { Search } from "lucide-react";
import { NativeSelect, type Option } from "@/components/form-fields";
import { SubmitOnChange } from "@/components/submit-on-change";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { FilterForm, ResultsLink } from "@/components/pending-navigation";

export type Chip = { label: string; href: string; count: number; active: boolean };

/** Search and filters kept in the URL, so a filtered list can be shared or bookmarked. */
export function ListToolbar({
  q,
  placeholder = "Search",
  filters = [],
  chips,
  keep = {},
}: {
  q?: string;
  placeholder?: string;
  filters?: { name: string; value?: string; options: Option[]; all: string }[];
  /** Saved views with live counts, e.g. "Needs you · 2" (docs/design/03_DESIGN_SYSTEM.md §2). */
  chips?: Chip[];
  /** Parameters a search keeps, e.g. the active chip. */
  keep?: Record<string, string>;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      {chips && (
        <nav aria-label="Views" className="flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <ResultsLink
              key={c.label}
              href={c.href}
              aria-current={c.active ? "page" : undefined}
              className={cn(
                "pressable inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm",
                c.active ? "border-foreground bg-foreground text-background" : "bg-background hover:bg-accent",
              )}
            >
              {c.label}
              <span className={cn("tabular text-xs", c.active ? "text-background/80" : "text-muted-foreground")}>{c.count}</span>
            </ResultsLink>
          ))}
        </nav>
      )}
    <FilterForm className="flex flex-wrap items-center gap-2" role="search">
      {Object.entries(keep).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className="relative w-full sm:w-64">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input name="q" defaultValue={q} placeholder={placeholder} aria-label="Search" className="pl-8" />
      </div>
      {filters.map((f) => (
        <NativeSelect key={f.name} name={f.name} defaultValue={f.value ?? ""} options={f.options} placeholder={f.all} aria-label={f.all} className="w-auto" />
      ))}
      {filters.length > 0 && <SubmitOnChange />}
      <Button type="submit" variant="outline">Search</Button>
    </FilterForm>
    </div>
  );
}

export function param(value: string | string[] | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Escapes a search term for a PostgREST `ilike` filter. */
export function ilike(term: string) {
  return `%${term.replace(/[%_,()\\]/g, (c) => `\\${c}`)}%`;
}

/**
 * "All" plus one chip per status, counted from the statuses the viewer can read (RLS applies).
 * `keep` holds the other filters, so switching chip keeps them; the page always resets to 1.
 */
export function statusChips({
  path,
  statuses,
  map,
  active,
  keep = {},
  name = "status",
  allLabel = "All",
  hideEmpty = false,
}: {
  path: string;
  statuses: string[];
  map: Record<string, { label: string }>;
  active: string;
  keep?: Record<string, string>;
  name?: string;
  allLabel?: string;
  hideEmpty?: boolean;
}): Chip[] {
  const href = (value: string) => {
    const sp = new URLSearchParams(keep);
    if (value) sp.set(name, value);
    const qs = sp.toString();
    return qs ? `${path}?${qs}` : path;
  };
  const count = (v: string) => statuses.filter((s) => s === v).length;
  return [
    { label: allLabel, href: href(""), count: statuses.length, active: !active },
    ...Object.entries(map)
      .filter(([value]) => !hideEmpty || count(value) > 0 || active === value)
      .map(([value, s]) => ({ label: s.label, href: href(value), count: count(value), active: active === value })),
  ];
}

/** Drops empty values, for building `keep` and pagination parameters. */
export function compact(params: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v));
}
