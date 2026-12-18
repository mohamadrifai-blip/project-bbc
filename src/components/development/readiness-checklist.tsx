import { Check, X } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export type Check = { label: string; met: boolean; detail?: string; href?: string };

/** The four readiness rules, each with a mark, the word Met or Not met, and what is missing (§5.8). */
export function ReadinessChecklist({ checks }: { checks: Check[] }) {
  return (
    <ul className="divide-y text-sm">
      {checks.map((c) => {
        const Icon = c.met ? Check : X;
        return (
          <li key={c.label} className="flex flex-wrap items-start gap-x-3 gap-y-1 py-2.5">
            <span className={cn("inline-flex w-24 shrink-0 items-center gap-1.5 font-medium", c.met ? "text-tone-success-fg" : "text-tone-danger-fg")}>
              <Icon aria-hidden className="size-4 shrink-0" />
              {c.met ? "Met" : "Not met"}
            </span>
            <span className="min-w-0 flex-1">
              {c.label}
              {c.detail && (
                <span className="block text-xs text-muted-foreground">
                  {c.href ? <Link href={c.href} className="hover:underline">{c.detail}</Link> : c.detail}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
