import { ACTION_ICONS } from "@/components/icons";
import Link from "next/link";
import { compact, ilike, ListToolbar, param } from "@/components/list-toolbar";
import { EmptyListRow } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PAGE_SIZE, Pagination, pageParam } from "@/components/pagination";
import { Status } from "@/components/status";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { CAN, hasAnyRole, LOGISTICS_ROLES } from "@/lib/auth/permissions";
import { formatDate, todayJakarta } from "@/lib/format";
import { SHIPMENT_STATUS, toOptions } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Shipments" };

export default async function ShipmentsPage({ searchParams }: PageProps<"/shipments">) {
  const user = await requireRole(LOGISTICS_ROLES);
  const sp = await searchParams;
  const filtered = Object.entries(sp).some(([k, v]) => k !== "page" && !!v);
  const page = pageParam(sp.page);
  const q = param(sp.q);
  const status = param(sp.status);
  const today = todayJakarta();
  const supabase = await createClient();
  let query = supabase
    .from("shipments")
    .select("id, shipment_number, tracking_number, etd, eta, status, courier_or_forwarder, forwarder:vendors(name), shipment_items(purchase_order_item_id)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) query = query.or(`shipment_number.ilike.${ilike(q)},tracking_number.ilike.${ilike(q)}`);
  if (status) query = query.eq("status", status);
  else query = query.neq("status", "cancelled");
  const { data: shipments, count } = await query;
  // PO numbers and vendors come from the tracking view: shipping and warehouse users cannot read PO prices.
  const itemIds = (shipments ?? []).flatMap((s) => s.shipment_items.map((i) => i.purchase_order_item_id));
  const { data: lines } = itemIds.length
    ? await supabase.from("po_tracking").select("purchase_order_item_id, purchase_order_id, po_number, vendor_name").in("purchase_order_item_id", itemIds)
    : { data: [] };
  const lineOf = new Map((lines ?? []).map((l) => [l.purchase_order_item_id, l]));
  const posOf = (s: NonNullable<typeof shipments>[number]) => {
    const seen = new Map<string, { id: string; number: string; vendor: string }>();
    for (const i of s.shipment_items) {
      const l = lineOf.get(i.purchase_order_item_id);
      if (l?.purchase_order_id) seen.set(l.purchase_order_id, { id: l.purchase_order_id, number: l.po_number ?? "", vendor: l.vendor_name ?? "" });
    }
    return [...seen.values()];
  };

  return (
    <>
      <PageHeader
        title="Shipments"
        description="Inbound shipments from vendors. One shipment can carry lines of several POs."
        actions={hasAnyRole(user.roles, CAN.manageShipments) && <Link href="/shipments/new" className={buttonVariants()}><ACTION_ICONS.create />New shipment</Link>}
      />
      <ListToolbar q={q} placeholder="Shipment or AWB number" filters={[{ name: "status", value: status, options: toOptions(SHIPMENT_STATUS), all: "Open (not cancelled)" }]} />
      <div className="rounded-lg border">
        <div className="overflow-x-auto">
<Table>
          <TableHeader>
            <TableRow>
              <TableHead>Shipment</TableHead>
              <TableHead>POs</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead>Forwarder</TableHead>
              <TableHead>AWB / tracking</TableHead>
              <TableHead>ETD</TableHead>
              <TableHead>ETA</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!shipments?.length && <EmptyListRow colSpan={8} noun="shipments" filtered={filtered} path="/shipments" />}
            {(shipments ?? []).map((s) => {
              const pos = posOf(s);
              const late = s.eta && s.eta < today && (s.status === "planned" || s.status === "in_transit");
              return (
                <TableRow key={s.id} className={s.status === "cancelled" ? "text-muted-foreground" : undefined}>
                  <TableCell><Link href={`/shipments/${s.id}`} className="font-medium text-primary hover:underline">{s.shipment_number}</Link></TableCell>
                  <TableCell className="whitespace-normal">
                    {pos.length === 0 ? <span className="text-muted-foreground">—</span> : pos.map((p, i) => (
                      <span key={p.id}>{i > 0 && ", "}<Link href={`/purchase-orders/${p.id}`} className="hover:underline">{p.number}</Link></span>
                    ))}
                  </TableCell>
                  <TableCell className="whitespace-normal">{[...new Set(pos.map((p) => p.vendor))].join(", ")}</TableCell>
                  <TableCell>{s.forwarder?.name ?? s.courier_or_forwarder}</TableCell>
                  <TableCell className="tabular">{s.tracking_number}</TableCell>
                  <TableCell className="tabular">{formatDate(s.etd)}</TableCell>
                  <TableCell className="tabular">{formatDate(s.eta)} {late && <StatusBadge tone="danger">Late</StatusBadge>}</TableCell>
                  <TableCell><Status map={SHIPMENT_STATUS} value={s.status} /></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
</div>
        <Pagination page={page} total={count ?? 0} path="/shipments" searchParams={compact({ q, status })} />
      </div>
    </>
  );
}
