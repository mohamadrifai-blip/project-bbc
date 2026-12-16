import { NativeSelect, type Option } from "@/components/form-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Search and filters kept in the URL, so a filtered list can be shared or bookmarked. */
export function ListToolbar({
  q,
  placeholder = "Search",
  filters = [],
}: {
  q?: string;
  placeholder?: string;
  filters?: { name: string; value?: string; options: Option[]; all: string }[];
}) {
  return (
    <form method="get" className="mb-4 flex flex-wrap items-center gap-2" role="search">
      <Input name="q" defaultValue={q} placeholder={placeholder} aria-label="Search" className="w-64" />
      {filters.map((f) => (
        <NativeSelect key={f.name} name={f.name} defaultValue={f.value ?? ""} options={f.options} placeholder={f.all} aria-label={f.all} className="w-auto" />
      ))}
      <Button type="submit" variant="outline">Apply</Button>
    </form>
  );
}

export function param(value: string | string[] | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Escapes a search term for a PostgREST `ilike` filter. */
export function ilike(term: string) {
  return `%${term.replace(/[%_,()\\]/g, (c) => `\\${c}`)}%`;
}
