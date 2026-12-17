import Link from "next/link";
import { Code } from "@/components/code";
import { compact, ilike, ListToolbar, param, statusChips } from "@/components/list-toolbar";
import { NextStep } from "@/components/next-step";
import { PAGE_SIZE, Pagination, pageParam } from "@/components/pagination";
import { StageLine } from "@/components/stage-line";
import { EmptyListRow } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Status } from "@/components/status";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { canReadCommercial, PO_TRACKING_ROLES, type Role } from "@/lib/auth/permissions";
import { formatDate, formatMoney } from "@/lib/format";
import { isMine, stageOfPurchaseOrder } from "@/lib/stage";
import { loadPoFacts } from "@/lib/stage-data";
import { PO_STATUS } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Purchase orders" };

export default async function PurchaseOrdersPage({ searchParams }: PageProps<"/purchase-orders">) {
  const user = await requireRole(PO_TRACKING_ROLES);
  const sp = await searchParams;
  const q = param(sp.q);
  const status = param(sp.status);
  const page = pageParam(sp.page);
  const commercial = canReadCommercial(user.roles);
  const list = { q, status, page, roles: user.roles };
  // Chip counts come from the same source each view lists: the PO table, or one tracking row per PO.
  const supabase = await createClient();
  const { data: all } = commercial
    ? await supabase.from("purchase_orders").select("status")
    : await supabase.from("po_tracking").select("status").eq("line_no", 1);

  return (
    <>
      <PageHeader
        title="Purchase orders"
        description={commercial ? "Issued when Procurement records the signed PO. Invoices and payments are recorded on each PO." : "Ordered items and their status. Prices are not shown."}
      />
      <ListToolbar
        q={q}
        placeholder="PO number"
        chips={statusChips({ path: "/purchase-orders", statuses: (all ?? []).flatMap((r) => (r.status ? [r.status] : [])), map: PO_STATUS, active: status })}
        keep={compact({ status })}
      />
      {commercial ? <CommercialList {...list} /> : <TrackingList {...list} />}
    </>
  );
}

type ListProps = { q: string; status: string; page: number; roles: readonly Role[] };

async function CommercialList({ q, status, page, roles }: ListProps) {
  const supabase = await createClient();
  let query = supabase
    .from("purchase_orders")
    .select("id, po_number, po_date, status, currency_code, expected_delivery_date, vendors(name), companies(code), purchase_requests(requirements(requirement_code, title))", { count: "exact" })
    .order("po_date", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) query = query.ilike("po_number", ilike(q));
  if (status) query = query.eq("status", status);
  const { data: rows, count } = await query;
  const [{ data: sums }, facts] = await Promise.all([
    supabase.from("po_financial_summary").select("*").in("purchase_order_id", (rows ?? []).map((r) => r.id)),
    loadPoFacts(supabase, rows ?? []),
  ]);
  const sumOf = new Map((sums ?? []).map((s) => [s.purchase_order_id, s]));

  return (
    <div className="rounded-lg border">
      <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>PO</TableHead>
            <TableHead>Vendor</TableHead>
            <TableHead>Requirement</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead className="text-right">Outstanding</TableHead>
            <TableHead>Where it is</TableHead>
            <TableHead>Next</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {!rows?.length && <EmptyListRow colSpan={7} noun="purchase orders" filtered={!!(q || status)} path="/purchase-orders" />}
          {(rows ?? []).map((r) => {
            const s = sumOf.get(r.id);
            const req = r.purchase_requests?.requirements;
            const f = facts.get(r.id);
            const progress = f ? stageOfPurchaseOrder(f) : null;
            const mine = !!progress?.next && isMine(progress.next.owner, roles);
            return (
              <TableRow key={r.id} className={mine ? "bg-row-selected/60" : undefined}>
                <TableCell>
                  <Link href={`/purchase-orders/${r.id}`} className="font-medium text-primary hover:underline"><Code>{r.po_number}</Code></Link>
                  <span className="block text-xs text-muted-foreground">{formatDate(r.po_date)} · {r.companies?.code}</span>
                </TableCell>
                <TableCell>{r.vendors?.name}</TableCell>
                <TableCell className="whitespace-normal">{req ? <><Code>{req.requirement_code}</Code> {req.title}</> : <span className="text-muted-foreground">Legacy</span>}</TableCell>
                <TableCell className="tabular text-right">
                  {formatMoney(s?.total)} <span className="text-muted-foreground">{r.currency_code}</span>
                  <span className="block text-xs text-muted-foreground">invoiced {formatMoney(s?.invoiced_net)}</span>
                </TableCell>
                <TableCell className="tabular text-right">
                  {formatMoney(s?.outstanding)} <span className="text-muted-foreground">{r.currency_code}</span>
                </TableCell>
                <TableCell>{progress ? <StageLine stage={progress.stage} next={progress.next} /> : <Status map={PO_STATUS} value={r.status} />}</TableCell>
                <TableCell>{progress && <NextStep step={progress.next} mine={mine} />}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      </div>
      <Pagination page={page} total={count ?? 0} path="/purchase-orders" searchParams={compact({ q, status })} />
    </div>
  );
}

async function TrackingList({ q, status, page, roles }: ListProps) {
  const supabase = await createClient();
  let query = supabase
    .from("po_tracking")
    .select("purchase_order_id, po_number, po_date, status, expected_delivery_date, vendor_name, requirement_code, requirement_title, project_code", { count: "exact" })
    .eq("line_no", 1)
    .order("po_date", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) query = query.ilike("po_number", ilike(q));
  if (status) query = query.eq("status", status);
  const { data: rows, count } = await query;
  const facts = await loadPoFacts(supabase, (rows ?? []).flatMap((r) => (r.purchase_order_id && r.status ? [{ id: r.purchase_order_id, status: r.status }] : [])));

  return (
    <div className="rounded-lg border">
      <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>PO</TableHead>
            <TableHead>Vendor</TableHead>
            <TableHead>Requirement</TableHead>
            <TableHead>Project</TableHead>
            <TableHead>Expected delivery</TableHead>
            <TableHead>Where it is</TableHead>
            <TableHead>Next</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {!rows?.length && <EmptyListRow colSpan={7} noun="purchase orders" filtered={!!(q || status)} path="/purchase-orders" />}
          {(rows ?? []).map((r) => {
            const f = r.purchase_order_id ? facts.get(r.purchase_order_id) : undefined;
            const progress = f ? stageOfPurchaseOrder(f) : null;
            const mine = !!progress?.next && isMine(progress.next.owner, roles);
            return (
            <TableRow key={r.purchase_order_id} className={mine ? "bg-row-selected/60" : undefined}>
              <TableCell>
                <Link href={`/purchase-orders/${r.purchase_order_id}`} className="font-medium text-primary hover:underline"><Code>{r.po_number}</Code></Link>
                <span className="block text-xs text-muted-foreground">{formatDate(r.po_date)}</span>
              </TableCell>
              <TableCell>{r.vendor_name}</TableCell>
              <TableCell className="whitespace-normal">{r.requirement_code ? <><Code>{r.requirement_code}</Code> {r.requirement_title}</> : "—"}</TableCell>
              <TableCell>{r.requirement_code ? (r.project_code ?? "Internal") : "—"}</TableCell>
              <TableCell className="tabular">{formatDate(r.expected_delivery_date)}</TableCell>
              <TableCell>{progress ? <StageLine stage={progress.stage} next={progress.next} /> : r.status && <Status map={PO_STATUS} value={r.status} />}</TableCell>
              <TableCell>{progress && <NextStep step={progress.next} mine={mine} />}</TableCell>
            </TableRow>
            );
          })}
        </TableBody>
      </Table>
      </div>
      <Pagination page={page} total={count ?? 0} path="/purchase-orders" searchParams={compact({ q, status })} />
    </div>
  );
}
