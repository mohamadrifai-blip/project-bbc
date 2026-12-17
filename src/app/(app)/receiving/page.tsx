import { ACTION_ICONS } from "@/components/icons";
import Link from "next/link";
import { compact, ilike, ListToolbar, param, statusChips } from "@/components/list-toolbar";
import { EmptyListRow } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PAGE_SIZE, Pagination, pageParam } from "@/components/pagination";
import { Status } from "@/components/status";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { CAN, hasAnyRole, LOGISTICS_ROLES } from "@/lib/auth/permissions";
import { formatDateTime } from "@/lib/format";
import { labelOf, RECEIPT_STATUS, RECEIPT_TYPES } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Receiving" };

export default async function ReceivingPage({ searchParams }: PageProps<"/receiving">) {
  const user = await requireRole(LOGISTICS_ROLES);
  const sp = await searchParams;
  const filtered = Object.entries(sp).some(([k, v]) => k !== "page" && !!v);
  const page = pageParam(sp.page);
  const q = param(sp.q);
  const status = param(sp.status);
  const type = param(sp.type);
  const supabase = await createClient();
  let query = supabase
    .from("goods_receipts")
    .select("id, receipt_number, purchase_order_id, receipt_type, received_at, status, receiver:profiles!goods_receipts_received_by_fkey(full_name), shipments(id, shipment_number)", { count: "exact" })
    .order("received_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) query = query.ilike("receipt_number", ilike(q));
  if (status) query = query.eq("status", status);
  if (type) query = query.eq("receipt_type", type);
  let counts = supabase.from("goods_receipts").select("status");
  if (type) counts = counts.eq("receipt_type", type);
  const [{ data: receipts, count }, { data: all }] = await Promise.all([query, counts]);
  const poIds = [...new Set((receipts ?? []).map((r) => r.purchase_order_id))];
  const { data: pos } = poIds.length
    ? await supabase.from("po_tracking").select("purchase_order_id, po_number, vendor_name").eq("line_no", 1).in("purchase_order_id", poIds)
    : { data: [] };
  const poOf = new Map((pos ?? []).map((p) => [p.purchase_order_id, p]));

  return (
    <>
      <PageHeader
        title="Receiving"
        description="Goods are received in two steps: record the arrival, then complete the inspection. Stock exists only after inspection."
        actions={
          <div className="flex gap-2">
            {hasAnyRole(user.roles, CAN.receiveGoods) && <Link href="/receiving/new" className={buttonVariants()}><ACTION_ICONS.receive />Record arrival</Link>}
            {hasAnyRole(user.roles, CAN.acceptServices) && <Link href="/receiving/new?type=service" className={buttonVariants({ variant: "outline" })}><ACTION_ICONS.inspect />Accept a service</Link>}
          </div>
        }
      />
      <ListToolbar
        q={q}
        placeholder="Receipt number"
        chips={statusChips({ path: "/receiving", statuses: (all ?? []).map((r) => r.status), map: RECEIPT_STATUS, active: status, keep: compact({ type }) })}
        keep={compact({ status })}
        filters={[{ name: "type", value: type, options: RECEIPT_TYPES, all: "Any type" }]}
      />
      <div className="rounded-lg border">
        <div className="overflow-x-auto">
<Table>
          <TableHeader>
            <TableRow>
              <TableHead>Receipt</TableHead>
              <TableHead>PO</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Shipment</TableHead>
              <TableHead>Arrived</TableHead>
              <TableHead>Received by</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!receipts?.length && <EmptyListRow colSpan={8} noun="receipts" filtered={filtered} path="/receiving" />}
            {(receipts ?? []).map((r) => {
              const po = poOf.get(r.purchase_order_id);
              return (
                <TableRow key={r.id} className={r.status === "voided" ? "text-muted-foreground" : undefined}>
                  <TableCell><Link href={`/receiving/${r.id}`} className="font-medium text-primary hover:underline">{r.receipt_number}</Link></TableCell>
                  <TableCell><Link href={`/purchase-orders/${r.purchase_order_id}`} className="hover:underline">{po?.po_number}</Link></TableCell>
                  <TableCell>{po?.vendor_name}</TableCell>
                  <TableCell>{labelOf(RECEIPT_TYPES, r.receipt_type)}</TableCell>
                  <TableCell>{r.shipments && <Link href={`/shipments/${r.shipments.id}`} className="hover:underline">{r.shipments.shipment_number}</Link>}</TableCell>
                  <TableCell className="tabular">{formatDateTime(r.received_at)}</TableCell>
                  <TableCell>{r.receiver?.full_name}</TableCell>
                  <TableCell><Status map={RECEIPT_STATUS} value={r.status} /></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
</div>
        <Pagination page={page} total={count ?? 0} path="/receiving" searchParams={compact({ q, status, type })} />
      </div>
    </>
  );
}
