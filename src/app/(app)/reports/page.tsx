import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth/current-user";
import { REPORT_CATEGORIES, reportsFor } from "@/lib/reports";

export const metadata = { title: "Reports" };

export default async function ReportsPage() {
  const user = await requireUser();
  const reports = reportsFor(user.roles);
  return (
    <>
      <PageHeader title="Reports" description="Each report states its measure (D-47). Totals are per currency and add up to the rows listed. Export to CSV or print." />
      {!reports.length ? (
        <p className="text-sm text-muted-foreground">No reports for your role.</p>
      ) : (
        <div className="grid gap-8">
          {REPORT_CATEGORIES.map((category) => {
            const items = reports.filter((r) => r.category === category);
            if (!items.length) return null;
            return (
              <section key={category} aria-labelledby={`reports-${category}`}>
                <h2 id={`reports-${category}`} className="mb-2 text-xs text-muted-foreground">{category}</h2>
                <ul className="divide-y overflow-hidden rounded-lg border">
                  {items.map((r) => (
                    <li key={r.id}>
                      <Link href={`/reports/${r.id}`} className="flex items-center gap-3 px-4 py-3 outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                          <r.icon aria-hidden className="size-[18px]" />
                        </span>
                        <span className="grid min-w-0 flex-1 gap-0.5">
                          <span className="text-sm font-medium">{r.title}</span>
                          <span className="text-xs text-muted-foreground">{r.description}</span>
                        </span>
                        <span className="hidden shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground sm:block">{r.tag}</span>
                        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
