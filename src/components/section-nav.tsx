import Link from "next/link";
import { cn } from "@/lib/utils";

export type SectionNavItem = { href: string; label: string; count?: number; attention?: boolean };

/**
 * Sub-pages of one record, as plain links under its header (03_COMPONENT_SPECIFICATION.md §5.1).
 * Below md it scrolls sideways inside itself; the current item is underlined and marked aria-current.
 */
export function SectionNav({ label, items, current }: { label: string; items: SectionNavItem[]; current: string }) {
  return (
    <nav aria-label={label} className="mb-8 -mt-2 border-b">
      <ul className="-mb-px flex gap-6 overflow-x-auto [scrollbar-width:none]">
        {items.map((item) => {
          const active = item.href === current;
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-10 items-center gap-1.5 border-b-2 text-sm whitespace-nowrap",
                  active ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
                {item.count !== undefined && <span className="tabular text-xs text-muted-foreground">{item.count}</span>}
                {item.attention && (
                  <>
                    <span aria-hidden className="size-1.5 rounded-full bg-tone-danger-fg" />
                    <span className="sr-only">(needs attention)</span>
                  </>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
