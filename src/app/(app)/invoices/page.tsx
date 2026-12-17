import Link from "next/link";
import { compact, ilike, ListToolbar, param } from "@/components/list-toolbar";
import { EmptyListRow } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PAGE_SIZE, Pagination, pageParam } from "@/components/pagination";
import { Status } from "@/components/status";
import { StatusBadge } from "@/components/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { COMMERCIAL_READ_ROLES } from "@/lib/auth/permissions";
import { addDays, formatDate, formatMoney, todayJakarta } from "@/lib/format";
import { PAYMENT_STATE, toOptions } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Invoices" };

const WHEN = [
  { value: "overdue", label: "Overdue" },
  { value: "due7", label: "Due in 7 days" },
  { value: "due14", label: "Due in 14 days" },
];

export default async function InvoicesPage({ searchParams }: PageProps<"/invoices">) {
  await requireRole(COMMERCIAL_READ_ROLES);
  const sp = await searchParams;
  const filtered = Object.entries(sp).some(([k, v]) => k !== "page" && !!v);
  const page = pageParam(sp.page);
  const q = param(sp.q);
  const state = param(sp.state);
  const when = param(sp.when);
  const today = todayJakarta();
  const supabase = await createClient();
  let query = supabase
    .from("invoices")
    .select("id, vendor_invoice_number, invoice_type, invoice_date, due_date, currency_code, total_amount, status, vendors(name), purchase_orders(id, po_number), shipments(id, shipment_number)", { count: "exact" })
    .order("due_date", { ascending: true, nullsFirst: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) query = query.ilike("vendor_invoice_number", ilike(q));
  if (when) query = query.eq("status", "recorded");
  if (when === "overdue") query = query.lt("due_date", today);
  if (when === "due7" || when === "due14") query = query.gte("due_date", today).lte("due_date", addDays(today, when === "due7" ? 7 : 14));
  const { data: invoices, count } = await query;
  const { data: balances } = await supabase.from("invoice_balances").select("*").in("invoice_id", (invoices ?? []).map((i) => i.id));
  const balanceOf = new Map((balances ?? []).map((b) => [b.invoice_id, b]));
  // Payment state is derived, so it is filtered here; due windows only list what is still owed.
  const rows = (invoices ?? []).filter((i) => {
    const b = balanceOf.get(i.id);
    if (state && b?.payment_state !== state) return false;
    if (when && Number(b?.outstanding_amount ?? 0) <= 0) return false;
    return true;
  });

  return (
    <>
      <PageHeader title="Invoices" description="Recorded on each purchase order, or on a shipment for forwarder invoices. Amounts are shown in each invoice's own currency." />
      <ListToolbar
        q={q}
        placeholder="Vendor invoice number"
        filters={[
          { name: "when", value: when, options: WHEN, all: "Any due date" },
          { name: "state", value: state, options: toOptions(PAYMENT_STATE), all: "Any payment state" },
        ]}
      />
      <div className="rounded-lg border">
        <div className="overflow-x-auto">
<Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead>PO or shipment</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Due</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="text-right">Paid</TableHead>
              <TableHead className="text-right">Outstanding</TableHead>
              <TableHead>State</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && <EmptyListRow colSpan={9} noun="invoices" filtered={filtered} path="/invoices" />}
            {rows.map((i) => {
              const b = balanceOf.get(i.id);
              return (
                <TableRow key={i.id} className={i.status === "cancelled" ? "text-muted-foreground" : undefined}>
                  <TableCell>
                    <Link href={`/invoices/${i.id}`} className="font-medium text-primary hover:underline">{i.vendor_invoice_number}</Link>
                    {i.invoice_type === "down_payment" && <span className="block text-xs text-muted-foreground">Down payment</span>}
                  </TableCell>
                  <TableCell>{i.vendors?.name}</TableCell>
                  <TableCell>
                    {i.purchase_orders && <Link href={`/purchase-orders/${i.purchase_orders.id}`} className="hover:underline">{i.purchase_orders.po_number}</Link>}
                    {i.shipments && <Link href={`/shipments/${i.shipments.id}`} className="hover:underline">{i.shipments.shipment_number}</Link>}
                  </TableCell>
                  <TableCell className="tabular">{formatDate(i.invoice_date)}</TableCell>
                  <TableCell className="tabular">
                    {formatDate(i.due_date)} {b?.is_overdue && <StatusBadge tone="danger">Overdue</StatusBadge>}
                  </TableCell>
                  <TableCell className="tabular text-right">{formatMoney(i.total_amount, i.currency_code)}</TableCell>
                  <TableCell className="tabular text-right">{formatMoney(b?.paid_amount)}</TableCell>
                  <TableCell className="tabular text-right">{formatMoney(b?.outstanding_amount)}</TableCell>
                  <TableCell>{b?.payment_state && <Status map={PAYMENT_STATE} value={b.payment_state} />}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
</div>
        <Pagination page={page} total={count ?? 0} path="/invoices" searchParams={compact({ q, state, when })} />
      </div>
    </>
  );
}
