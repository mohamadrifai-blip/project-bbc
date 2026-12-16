import Link from "next/link";
import { Code } from "@/components/code";
import { ilike, ListToolbar, param } from "@/components/list-toolbar";
import { PageHeader } from "@/components/page-header";
import { Status } from "@/components/status";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { canReadCommercial, PO_TRACKING_ROLES } from "@/lib/auth/permissions";
import { formatDate, formatMoney } from "@/lib/format";
import { PO_STATUS, toOptions } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Purchase orders · Procurement Hub" };

export default async function PurchaseOrdersPage({ searchParams }: PageProps<"/purchase-orders">) {
  const user = await requireRole(PO_TRACKING_ROLES);
  const sp = await searchParams;
  const q = param(sp.q);
  const status = param(sp.status);
  const commercial = canReadCommercial(user.roles);

  return (
    <>
      <PageHeader
        title="Purchase orders"
        description={commercial ? "Issued when Procurement records the signed PO. Invoices and payments are recorded on each PO." : "Ordered items and their status. Prices are not shown."}
      />
      <ListToolbar q={q} placeholder="PO number" filters={[{ name: "status", value: status, options: toOptions(PO_STATUS), all: "All statuses" }]} />
      {commercial ? <CommercialList q={q} status={status} /> : <TrackingList q={q} status={status} />}
    </>
  );
}

async function CommercialList({ q, status }: { q: string; status: string }) {
  const supabase = await createClient();
  let query = supabase
    .from("purchase_orders")
    .select("id, po_number, po_date, status, currency_code, expected_delivery_date, vendors(name), companies(code), purchase_requests(requirements(requirement_code, title))")
    .order("po_date", { ascending: false })
    .limit(200);
  if (q) query = query.ilike("po_number", ilike(q));
  if (status) query = query.eq("status", status);
  const { data: rows } = await query;
  const { data: sums } = await supabase.from("po_financial_summary").select("*").in("purchase_order_id", (rows ?? []).map((r) => r.id));
  const sumOf = new Map((sums ?? []).map((s) => [s.purchase_order_id, s]));

  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>PO</TableHead>
            <TableHead>Vendor</TableHead>
            <TableHead>Requirement</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead className="text-right">Invoiced</TableHead>
            <TableHead className="text-right">Outstanding</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {!rows?.length && <TableRow><TableCell colSpan={7} className="text-muted-foreground">No purchase orders match.</TableCell></TableRow>}
          {(rows ?? []).map((r) => {
            const s = sumOf.get(r.id);
            const req = r.purchase_requests?.requirements;
            return (
              <TableRow key={r.id}>
                <TableCell>
                  <Link href={`/purchase-orders/${r.id}`} className="font-medium text-primary hover:underline">{r.po_number}</Link>
                  <span className="block text-xs text-muted-foreground">{formatDate(r.po_date)} · {r.companies?.code}</span>
                </TableCell>
                <TableCell>{r.vendors?.name}</TableCell>
                <TableCell className="whitespace-normal">{req ? <><Code>{req.requirement_code}</Code> {req.title}</> : <span className="text-muted-foreground">Legacy</span>}</TableCell>
                <TableCell className="tabular text-right">{formatMoney(s?.total, r.currency_code)}</TableCell>
                <TableCell className="tabular text-right">{formatMoney(s?.invoiced_net)}</TableCell>
                <TableCell className="tabular text-right">{formatMoney(s?.outstanding)}</TableCell>
                <TableCell><Status map={PO_STATUS} value={r.status} /></TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

async function TrackingList({ q, status }: { q: string; status: string }) {
  const supabase = await createClient();
  let query = supabase
    .from("po_tracking")
    .select("purchase_order_id, po_number, po_date, status, expected_delivery_date, vendor_name, requirement_code, requirement_title, project_code")
    .eq("line_no", 1)
    .order("po_date", { ascending: false })
    .limit(200);
  if (q) query = query.ilike("po_number", ilike(q));
  if (status) query = query.eq("status", status);
  const { data: rows } = await query;

  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>PO</TableHead>
            <TableHead>Vendor</TableHead>
            <TableHead>Requirement</TableHead>
            <TableHead>Project</TableHead>
            <TableHead>Expected delivery</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {!rows?.length && <TableRow><TableCell colSpan={6} className="text-muted-foreground">No purchase orders match.</TableCell></TableRow>}
          {(rows ?? []).map((r) => (
            <TableRow key={r.purchase_order_id}>
              <TableCell>
                <Link href={`/purchase-orders/${r.purchase_order_id}`} className="font-medium text-primary hover:underline">{r.po_number}</Link>
                <span className="block text-xs text-muted-foreground">{formatDate(r.po_date)}</span>
              </TableCell>
              <TableCell>{r.vendor_name}</TableCell>
              <TableCell className="whitespace-normal">{r.requirement_code ? <><Code>{r.requirement_code}</Code> {r.requirement_title}</> : "—"}</TableCell>
              <TableCell>{r.requirement_code ? (r.project_code ?? "Internal") : "—"}</TableCell>
              <TableCell className="tabular">{formatDate(r.expected_delivery_date)}</TableCell>
              <TableCell>{r.status && <Status map={PO_STATUS} value={r.status} />}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
