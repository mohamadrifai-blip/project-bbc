import Link from "next/link";
import { NativeSelect } from "@/components/form-fields";
import { compact, param } from "@/components/list-toolbar";
import { EmptyListRow } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PAGE_SIZE, Pagination, pageParam } from "@/components/pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireUser } from "@/lib/auth/current-user";
import { formatDateTime, formatQuantity } from "@/lib/format";
import { labelOf, MOVEMENT_TYPES, REASON_CATEGORIES } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { FilterForm } from "@/components/pending-navigation";

export const metadata = { title: "Stock movements" };

/** The stock ledger: never edited, only added to (corrections are new movements). */
export default async function MovementsPage({ searchParams }: PageProps<"/inventory/movements">) {
  await requireUser();
  const sp = await searchParams;
  const filtered = Object.entries(sp).some(([k, v]) => k !== "page" && !!v);
  const page = pageParam(sp.page);
  const product = param(sp.product);
  const location = param(sp.location);
  const type = param(sp.type);
  const project = param(sp.project);
  const from = param(sp.from);
  const to = param(sp.to);
  const supabase = await createClient();
  let query = supabase
    .from("stock_movements")
    .select(
      "id, movement_type, quantity_delta, movement_date, pic_name, reason_category, reason, notes, products(id, name), inventory_locations(code), projects(id, project_code), assets(id, serial_number), goods_receipt_items(goods_receipt_id, goods_receipts(receipt_number)), creator:profiles!stock_movements_created_by_fkey(full_name)",
      { count: "exact" },
    )
    .order("movement_date", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (product) query = query.eq("product_id", product);
  if (location) query = query.eq("location_id", location);
  if (type) query = query.eq("movement_type", type);
  if (project) query = query.eq("project_id", project);
  if (from) query = query.gte("movement_date", `${from}T00:00:00+07:00`);
  if (to) query = query.lte("movement_date", `${to}T23:59:59+07:00`);
  const [{ data: rows, count }, { data: products }, { data: locations }, { data: projects }] = await Promise.all([
    query,
    supabase.from("products").select("id, name").in("tracking_type", ["bulk", "serial"]).order("name"),
    supabase.from("inventory_locations").select("id, code").order("code"),
    supabase.from("projects").select("id, project_code").order("project_code"),
  ]);

  return (
    <>
      <PageHeader title="Stock movements" description="Every change to stock, newest first. Movements are never edited; a correction is a new movement." />
      <FilterForm className="mb-4 flex flex-wrap items-center gap-2 text-sm" role="search">
        {[
          { name: "product", value: product, options: (products ?? []).map((p) => ({ value: p.id, label: p.name })), all: "All products" },
          { name: "location", value: location, options: (locations ?? []).map((l) => ({ value: l.id, label: l.code })), all: "All locations" },
          { name: "type", value: type, options: MOVEMENT_TYPES, all: "All types" },
          { name: "project", value: project, options: (projects ?? []).map((p) => ({ value: p.id, label: p.project_code })), all: "All projects" },
        ].map((f) => (
          <NativeSelect key={f.name} name={f.name} defaultValue={f.value} options={f.options} placeholder={f.all} aria-label={f.all} className="w-auto" />
        ))}
        <Input type="date" name="from" defaultValue={from} aria-label="From date" className="w-auto" />
        <Input type="date" name="to" defaultValue={to} aria-label="To date" className="w-auto" />
        <Button type="submit" variant="outline">Apply</Button>
      </FilterForm>
      <div className="rounded-lg border">
        <div className="overflow-x-auto">
<Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Quantity</TableHead>
              <TableHead>Reference</TableHead>
              <TableHead>By</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!rows?.length && <EmptyListRow colSpan={7} noun="stock movements" filtered={filtered} path="/inventory/movements" />}
            {(rows ?? []).map((m) => (
              <TableRow key={m.id}>
                <TableCell className="tabular">{formatDateTime(m.movement_date)}</TableCell>
                <TableCell>
                  {m.products?.name}
                  {m.assets && <Link href={`/assets/${m.assets.id}`} className="ml-2 font-mono text-xs text-primary hover:underline">{m.assets.serial_number}</Link>}
                </TableCell>
                <TableCell>{m.inventory_locations?.code}</TableCell>
                <TableCell>{labelOf(MOVEMENT_TYPES, m.movement_type)}</TableCell>
                <TableCell className={`tabular text-right ${Number(m.quantity_delta) < 0 ? "text-tone-danger-fg" : ""}`}>
                  {Number(m.quantity_delta) > 0 ? "+" : ""}{formatQuantity(m.quantity_delta)}
                </TableCell>
                <TableCell className="whitespace-normal text-xs">
                  {m.goods_receipt_items && (
                    <Link href={`/receiving/${m.goods_receipt_items.goods_receipt_id}`} className="text-primary hover:underline">{m.goods_receipt_items.goods_receipts?.receipt_number}</Link>
                  )}
                  {m.projects && <Link href={`/projects/${m.projects.id}`} className="hover:underline">{m.projects.project_code}</Link>}
                  {m.pic_name && ` · PIC ${m.pic_name}`}
                  {m.reason_category && ` · ${labelOf(REASON_CATEGORIES, m.reason_category)}`}
                  {m.reason && `: ${m.reason}`}
                  {m.notes && <span className="block text-muted-foreground">{m.notes}</span>}
                </TableCell>
                <TableCell>{m.creator?.full_name}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
</div>
        <Pagination page={page} total={count ?? 0} path="/inventory/movements" searchParams={compact({ product, location, type, project, from, to })} />
      </div>
    </>
  );
}
