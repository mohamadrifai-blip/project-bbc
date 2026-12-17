import Link from "next/link";
import { compact, ilike, ListToolbar, param } from "@/components/list-toolbar";
import { EmptyListRow } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PAGE_SIZE, Pagination, pageParam } from "@/components/pagination";
import { Status } from "@/components/status";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireUser } from "@/lib/auth/current-user";
import { formatDate } from "@/lib/format";
import { ASSET_STATUS, labelOf, OWNERSHIP, toOptions } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Assets" };

export default async function AssetsPage({ searchParams }: PageProps<"/assets">) {
  await requireUser();
  const sp = await searchParams;
  const filtered = Object.entries(sp).some(([k, v]) => k !== "page" && !!v);
  const page = pageParam(sp.page);
  const q = param(sp.q);
  const status = param(sp.status);
  const ownership = param(sp.ownership);
  const product = param(sp.product);
  const location = param(sp.location);
  const supabase = await createClient();
  let query = supabase
    .from("assets")
    .select("id, serial_number, asset_tag, ownership, status, received_at, products(name), inventory_locations(code), projects(id, project_code), purchase_order_item_id", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) query = query.or(`serial_number.ilike.${ilike(q)},asset_tag.ilike.${ilike(q)}`);
  if (status) query = query.eq("status", status);
  else query = query.neq("status", "retired");
  if (ownership) query = query.eq("ownership", ownership);
  if (product) query = query.eq("product_id", product);
  if (location) query = query.eq("location_id", location);
  const { data: assets, count } = await query;
  const itemIds = (assets ?? []).flatMap((a) => (a.purchase_order_item_id ? [a.purchase_order_item_id] : []));
  const { data: lines } = itemIds.length
    ? await supabase.from("po_tracking").select("purchase_order_item_id, purchase_order_id, po_number").in("purchase_order_item_id", itemIds)
    : { data: [] };
  const poOf = new Map((lines ?? []).map((l) => [l.purchase_order_item_id, l]));

  return (
    <>
      <PageHeader title="Assets" description="One record per serial unit, from receiving or a stock adjustment. Company equipment and client-project goods (D-22)." />
      <ListToolbar
        q={q}
        placeholder="Serial or asset tag"
        filters={[
          { name: "status", value: status, options: toOptions(ASSET_STATUS), all: "Not retired" },
          { name: "ownership", value: ownership, options: OWNERSHIP, all: "Any ownership" },
        ]}
      />
      <div className="rounded-lg border">
        <div className="overflow-x-auto">
<Table>
          <TableHeader>
            <TableRow>
              <TableHead>Serial</TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Ownership</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Location or project</TableHead>
              <TableHead>PO</TableHead>
              <TableHead>Received</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!assets?.length && <EmptyListRow colSpan={7} noun="assets" filtered={filtered} path="/assets" />}
            {(assets ?? []).map((a) => {
              const po = a.purchase_order_item_id ? poOf.get(a.purchase_order_item_id) : undefined;
              return (
                <TableRow key={a.id}>
                  <TableCell>
                    <Link href={`/assets/${a.id}`} className="font-mono font-medium text-primary hover:underline">{a.serial_number}</Link>
                    {a.asset_tag && <span className="block text-xs text-muted-foreground">{a.asset_tag}</span>}
                  </TableCell>
                  <TableCell>{a.products?.name}</TableCell>
                  <TableCell>{labelOf(OWNERSHIP, a.ownership)}</TableCell>
                  <TableCell><Status map={ASSET_STATUS} value={a.status} /></TableCell>
                  <TableCell>
                    {[a.inventory_locations?.code, a.projects?.project_code].filter(Boolean).join(" · ") || "—"}
                  </TableCell>
                  <TableCell>{po && <Link href={`/purchase-orders/${po.purchase_order_id}`} className="hover:underline">{po.po_number}</Link>}</TableCell>
                  <TableCell className="tabular">{formatDate(a.received_at)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
</div>
        <Pagination page={page} total={count ?? 0} path="/assets" searchParams={compact({ q, status, ownership, product, location })} />
      </div>
    </>
  );
}
