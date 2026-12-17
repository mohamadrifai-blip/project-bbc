import Link from "next/link";
import { compact, ilike, ListToolbar, param } from "@/components/list-toolbar";
import { PageHeader } from "@/components/page-header";
import { PAGE_SIZE, Pagination, pageParam } from "@/components/pagination";
import { Status } from "@/components/status";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { COMMERCIAL_READ_ROLES } from "@/lib/auth/permissions";
import { formatDate, formatMoney } from "@/lib/format";
import { labelOf, PAYMENT_METHODS, PAYMENT_STATUS, toOptions } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Payments" };

export default async function PaymentsPage({ searchParams }: PageProps<"/payments">) {
  await requireRole(COMMERCIAL_READ_ROLES);
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const q = param(sp.q);
  const status = param(sp.status);
  const supabase = await createClient();
  let query = supabase
    .from("payments")
    .select("id, payment_date, amount, currency_code, payment_method, payment_reference, status, invoices!inner(id, vendor_invoice_number, vendors(name))", { count: "exact" })
    .order("payment_date", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) query = query.ilike("invoices.vendor_invoice_number", ilike(q));
  if (status) query = query.eq("status", status);
  const { data: rows, count } = await query;

  return (
    <>
      <PageHeader title="Payments" description="Recorded from each invoice. A wrong payment is voided with a reason, never edited." />
      <ListToolbar q={q} placeholder="Vendor invoice number" filters={[{ name: "status", value: status, options: toOptions(PAYMENT_STATUS), all: "All" }]} />
      <div className="rounded-lg border">
        <div className="overflow-x-auto">
<Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Invoice</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Reference</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!rows?.length && <TableRow><TableCell colSpan={7} className="text-muted-foreground">No payments match.</TableCell></TableRow>}
            {(rows ?? []).map((p) => (
              <TableRow key={p.id} className={p.status === "voided" ? "text-muted-foreground" : undefined}>
                <TableCell className="tabular">{formatDate(p.payment_date)}</TableCell>
                <TableCell><Link href={`/invoices/${p.invoices.id}`} className="font-medium text-primary hover:underline">{p.invoices.vendor_invoice_number}</Link></TableCell>
                <TableCell>{p.invoices.vendors?.name}</TableCell>
                <TableCell className={`tabular text-right ${p.status === "voided" ? "line-through" : ""}`}>{formatMoney(p.amount, p.currency_code)}</TableCell>
                <TableCell>{labelOf(PAYMENT_METHODS, p.payment_method)}</TableCell>
                <TableCell>{p.payment_reference ?? "—"}</TableCell>
                <TableCell><Status map={PAYMENT_STATUS} value={p.status} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
</div>
        <Pagination page={page} total={count ?? 0} path="/payments" searchParams={compact({ q, status })} />
      </div>
    </>
  );
}
