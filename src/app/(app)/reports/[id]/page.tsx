import { EmptyRow } from "@/components/empty-state";
import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { NativeSelect } from "@/components/form-fields";
import { param } from "@/components/list-toolbar";
import { PageHeader } from "@/components/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireUser } from "@/lib/auth/current-user";
import { formatDate, formatDateTime, formatMoney, formatQuantity } from "@/lib/format";
import { describeFilters, FILTER_LABELS, filterOptions, reportById, runReport, type Cell, type Column, type FilterName, type Filters } from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "../print-button";
import { FilterForm } from "@/components/pending-navigation";

export async function generateMetadata({ params }: PageProps<"/reports/[id]">) {
  const def = reportById((await params).id);
  return { title: `${def?.title ?? "Report"}` };
}

function show(c: Column, v: Cell | undefined, currency?: Cell) {
  if (v == null || v === "") return "—";
  switch (c.kind) {
    case "money": return formatMoney(v, c.key === "amount_idr" ? "IDR" : (currency as string | undefined));
    case "quantity": return formatQuantity(v);
    case "date": return formatDate(String(v));
    default: return String(v);
  }
}

const numeric = (c: Column) => c.kind === "money" || c.kind === "quantity" || c.kind === "number";

export default async function ReportPage({ params, searchParams }: PageProps<"/reports/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const def = reportById(id);
  if (!def) notFound();
  const supabase = await createClient();
  const filters = Object.fromEntries(def.filters.map((f) => [f, param(sp[f])])) as Filters;
  const report = await runReport(id, supabase, user.roles, filters);
  if (!report) notFound();
  const options = await filterOptions(supabase, def);
  const filterText = describeFilters(report.filters, options);
  const query = new URLSearchParams(Object.entries(report.filters) as [string, string][]).toString();
  const generatedAt = formatDateTime(new Date());

  return (
    <>
      <BackLink href="/reports" className="print:hidden">Reports</BackLink>
      <PageHeader
        title={def.title}
        description={<>Measure: {def.measure(report.filters)}<span className="hidden print:inline"> · Filters: {filterText || "none"} · Generated {generatedAt}</span></>}
        actions={
          <span className="flex gap-2 print:hidden">
            <a href={`/reports/${id}/export${query ? `?${query}` : ""}`} className={buttonVariants({ variant: "outline" })} download>Export CSV</a>
            <PrintButton />
          </span>
        }
      />
      <FilterForm className="mb-4 flex flex-wrap items-end gap-3 print:hidden" aria-label="Filters">
        {def.filters.map((f: FilterName) =>
          f === "from" || f === "to" ? (
            <div key={f} className="grid gap-1.5">
              <Label htmlFor={`f-${f}`}>{FILTER_LABELS[f]}</Label>
              <Input id={`f-${f}`} type="date" name={f} defaultValue={report.filters[f] ?? ""} className="w-40" />
            </div>
          ) : (
            <div key={f} className="grid gap-1.5">
              <Label htmlFor={`f-${f}`}>{FILTER_LABELS[f]}</Label>
              <NativeSelect id={`f-${f}`} name={f} defaultValue={report.filters[f] ?? ""} options={options[f] ?? []}
                placeholder={f === "measure" ? undefined : "All"} className="w-auto max-w-64" />
            </div>
          ),
        )}
        {!!def.filters.length && <Button type="submit" variant="outline">Apply</Button>}
        {!!query && <Link href={`/reports/${id}`} className={buttonVariants({ variant: "ghost" })}>Clear</Link>}
      </FilterForm>
      <p className="mb-3 text-sm text-muted-foreground print:hidden">
        <span className="tabular">{report.rows.length}</span> rows{filterText && ` · ${filterText}`}
      </p>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              {report.columns.map((c) => <TableHead key={c.key} className={numeric(c) ? "text-right" : undefined}>{c.label}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {!report.rows.length && (
              <EmptyRow colSpan={report.columns.length}>No rows match.</EmptyRow>
            )}
            {report.rows.map((r, i) => (
              <TableRow key={i}>
                {report.columns.map((c, j) => (
                  <TableCell key={c.key} className={numeric(c) ? "tabular text-right" : undefined}>
                    {j === 0 && r._href ? <Link href={r._href} className="text-primary hover:underline">{show(c, r[c.key], r.currency)}</Link> : show(c, r[c.key], r.currency)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
          {!!report.totals.length && (
            <TableFooter>
              {report.totals.map((t) => (
                <TableRow key={t.currency}>
                  {report.columns.map((c, j) => (
                    <TableCell key={c.key} className={numeric(c) ? "tabular text-right font-medium" : "font-medium"}>
                      {j === 0
                        ? `Total ${t.currency}`
                        : c.key === "currency"
                          ? t.currency
                          : c.kind === "money" && c.key in t.values
                            ? <>
                                {show(c, t.values[c.key], t.currency)}
                                {c.key === "amount_idr" && !!t.values.unconverted && (
                                  <span className="block text-xs font-normal text-muted-foreground">{t.values.unconverted} unconverted</span>
                                )}
                              </>
                            : ""}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableFooter>
          )}
        </Table>
      </div>
      {report.columns.some((c) => c.key === "amount_idr") && (
        <p className="mt-3 text-xs text-muted-foreground">
          Totals are per currency and never added across currencies (D-44). The IDR column uses the rate recorded on the PO (committed, invoiced) or the payment (paid);
          rows without a recorded rate are counted as unconverted (Q-6).
        </p>
      )}
    </>
  );
}
