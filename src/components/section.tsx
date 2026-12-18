import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A titled part of a page: heading and a rule, no box (docs/design/03_DESIGN_SYSTEM.md §1.4).
 * Reached through heading navigation (h2). Deliberately not a named landmark region: pages have many
 * sections, and a region named "Amounts" or "Status" would also collide with form fields of that name.
 */
export function Section({
  title,
  count,
  aside,
  children,
  className,
  icon: Icon,
}: {
  title: string;
  /** Only where the section stands for a module, e.g. the dashboard groups (ICON_GUIDELINES.md §7). */
  icon?: LucideIcon;
  count?: number;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b pb-2">
        <h2 className={cn("text-sm font-semibold", Icon && "flex items-center gap-2")}>
          {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" />}
          {title}
          {count !== undefined && <span className="tabular ml-1.5 font-normal text-muted-foreground">{count}</span>}
        </h2>
        {aside && <div className="text-xs text-muted-foreground">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

/** Label/value pairs in two columns. */
export function Facts({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-[minmax(8rem,auto)_1fr] gap-x-6 gap-y-2 text-sm">
      {items.map((i) => (
        <div key={i.label} className="contents">
          <dt className="text-muted-foreground">{i.label}</dt>
          <dd className="whitespace-pre-line">{i.value === null || i.value === undefined || i.value === "" ? <span className="text-muted-foreground">—</span> : i.value}</dd>
        </div>
      ))}
    </dl>
  );
}
