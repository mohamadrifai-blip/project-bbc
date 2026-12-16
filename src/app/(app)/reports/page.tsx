import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth/current-user";
import { reportsFor } from "@/lib/reports";

export const metadata = { title: "Reports · Procurement Hub" };

export default async function ReportsPage() {
  const user = await requireUser();
  const reports = reportsFor(user.roles);
  return (
    <>
      <PageHeader title="Reports" description="Each report states its measure (D-47). Totals are per currency and add up to the rows listed. Export to CSV or print." />
      {!reports.length ? (
        <p className="text-sm text-muted-foreground">No reports for your role.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {reports.map((r) => (
            <li key={r.id}>
              <Link href={`/reports/${r.id}`} className="grid h-full gap-1 rounded-lg border p-4 hover:bg-muted/50">
                <span className="font-medium">{r.title}</span>
                <span className="text-sm text-muted-foreground">{r.description}</span>
                <span className="text-xs text-muted-foreground">Measure: {r.measure({})}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
