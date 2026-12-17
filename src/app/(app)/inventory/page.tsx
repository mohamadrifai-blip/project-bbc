import { ChevronRight } from "lucide-react";
import { ACTION_ICONS } from "@/components/icons";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Field, SelectField, TextAreaField, type Option } from "@/components/form-fields";
import { compact, ilike, ListToolbar, param } from "@/components/list-toolbar";
import { EmptyListRow } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PAGE_SIZE, Pagination, pageParam } from "@/components/pagination";
import { StockMeter } from "@/components/stock-meter";
import { StatusBadge } from "@/components/status-badge";
import { Section } from "@/components/section";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireUser } from "@/lib/auth/current-user";
import { CAN, hasAnyRole } from "@/lib/auth/permissions";
import { formatDateTime, formatQuantity } from "@/lib/format";
import { REASON_CATEGORIES } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { adjustStock, moveStock, releaseReservation, reserveStock } from "./actions";

export const metadata = { title: "Stock on hand" };

const LOW = [{ value: "low", label: "Low stock only" }];

export default async function StockPage({ searchParams }: PageProps<"/inventory">) {
  const user = await requireUser();
  const sp = await searchParams;
  const filtered = Object.entries(sp).some(([k, v]) => k !== "page" && !!v);
  const page = pageParam(sp.page);
  const q = param(sp.q);
  const location = param(sp.location);
  const low = param(sp.low);
  const supabase = await createClient();
  let query = supabase.from("stock_on_hand").select("*", { count: "exact" }).order("product_name").order("location_code").range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) query = query.or(`product_name.ilike.${ilike(q)},sku.ilike.${ilike(q)}`);
  if (location) query = query.eq("location_id", location);
  if (low) query = query.eq("low_stock", true);
  const [{ data: rows, count }, { data: locations }, { data: products }, { data: projects }, { data: reservations }] = await Promise.all([
    query,
    supabase.from("inventory_locations").select("id, code, name").eq("is_active", true).order("code"),
    supabase.from("products").select("id, name, sku, tracking_type").in("tracking_type", ["bulk", "serial"]).eq("is_active", true).order("name"),
    supabase.from("projects").select("id, project_code, name").not("status", "in", "(completed,cancelled)").order("project_code"),
    supabase
      .from("stock_reservations")
      .select("id, quantity, quantity_issued, created_at, notes, products(name), inventory_locations(code), projects(id, project_code, name)")
      .eq("status", "active")
      .order("created_at"),
  ]);
  // The minimum is per product across every location (stock_on_hand.low_stock), so the meter measures the product total.
  const minimumIds = [...new Set((rows ?? []).filter((r) => r.minimum_stock != null).map((r) => r.product_id!))];
  const { data: allLocations } = minimumIds.length
    ? await supabase.from("stock_on_hand").select("product_id, on_hand").in("product_id", minimumIds)
    : { data: [] };
  const totalOf = new Map<string, number>();
  for (const r of allLocations ?? []) totalOf.set(r.product_id!, (totalOf.get(r.product_id!) ?? 0) + Number(r.on_hand));
  const locationOptions = (locations ?? []).map((l) => ({ value: l.id, label: `${l.code} · ${l.name}` }));
  const label = (p: { name: string; sku: string | null }) => (p.sku ? `${p.name} (${p.sku})` : p.name);
  const bulk = (products ?? []).filter((p) => p.tracking_type === "bulk").map((p) => ({ value: p.id, label: label(p) }));
  const stocked = (products ?? []).map((p) => ({ value: p.id, label: `${label(p)}${p.tracking_type === "serial" ? " · serial" : ""}` }));
  const projectOptions = (projects ?? []).map((p) => ({ value: p.id, label: `${p.project_code} · ${p.name}` }));
  const canMove = hasAnyRole(user.roles, CAN.moveStock);
  const canReserve = hasAnyRole(user.roles, CAN.reserveStock);

  return (
    <>
      <PageHeader title="Stock on hand" description="Per product and location. Available = on hand − reserved. Serial units are issued, returned and moved from each asset." />
      <ListToolbar
        q={q}
        placeholder="Product or SKU"
        filters={[
          { name: "location", value: location, options: locationOptions, all: "All locations" },
          { name: "low", value: low, options: LOW, all: "Any level" },
        ]}
      />
      <div className="rounded-lg border">
        <div className="overflow-x-auto">
<Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Location</TableHead>
              <TableHead className="text-right">On hand</TableHead>
              <TableHead className="text-right">Reserved</TableHead>
              <TableHead className="text-right">Available</TableHead>
              <TableHead className="text-right">Product total vs minimum</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!rows?.length && <EmptyListRow colSpan={6} noun="stock" filtered={filtered} path="/inventory" />}
            {(rows ?? []).map((r) => (
              <TableRow key={`${r.product_id}-${r.location_id}`} className={Number(r.on_hand) === 0 ? "text-muted-foreground" : undefined}>
                <TableCell>
                  <Link href={`/inventory/movements?product=${r.product_id}&location=${r.location_id}`} className="font-medium text-primary hover:underline">{r.product_name}</Link>
                  {r.sku && <span className="ml-2 text-xs text-muted-foreground">{r.sku}</span>}
                  {r.tracking_type === "serial" && (
                    <Link href={`/assets?product=${r.product_id}&location=${r.location_id}`} className="ml-2 text-xs text-muted-foreground hover:underline">serial units</Link>
                  )}
                </TableCell>
                <TableCell>{r.location_code}</TableCell>
                <TableCell className="tabular text-right">{formatQuantity(r.on_hand)} {r.unit_code}</TableCell>
                <TableCell className="tabular text-right">{formatQuantity(r.reserved)}</TableCell>
                <TableCell className="tabular text-right font-medium">{formatQuantity(r.available)}</TableCell>
                <TableCell className="text-right">
                  <StockMeter onHand={totalOf.get(r.product_id!) ?? Number(r.on_hand)} minimum={r.minimum_stock == null ? null : Number(r.minimum_stock)} low={!!r.low_stock} />
                  {r.low_stock && <StatusBadge tone="warning" className="ml-2">Low</StatusBadge>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
</div>
        <Pagination page={page} total={count ?? 0} path="/inventory" searchParams={compact({ q, location, low })} />
      </div>

      <div className="mt-10 grid gap-10 xl:grid-cols-2">
        <Section title="Reservations"><div className="grid gap-4 text-sm">
            {!reservations?.length ? <p className="text-muted-foreground">No active reservations.</p> : (
              <ul className="divide-y border-y">
                {reservations.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <span>
                      <span className="font-medium">{r.products?.name}</span>{" "}
                      <span className="tabular">{formatQuantity(Number(r.quantity) - Number(r.quantity_issued))} left of {formatQuantity(r.quantity)}</span>{" "}
                      <span className="text-muted-foreground">
                        at {r.inventory_locations?.code} for <Link href={`/projects/${r.projects?.id}`} className="hover:underline">{r.projects?.project_code}</Link> · {formatDateTime(r.created_at)}
                      </span>
                    </span>
                    {canReserve && <ActionForm action={releaseReservation.bind(null, r.id)} submitLabel="Release" submitVariant="outline" className="flex"><span /></ActionForm>}
                  </li>
                ))}
              </ul>
            )}
            {canReserve && (
              <StockAction title="Reserve for a project" action={reserveStock} submitLabel="Reserve">
                <SelectField label="Product" name="product_id" options={bulk} placeholder="Choose" required />
                <SelectField label="Location" name="location_id" options={locationOptions} placeholder="Choose" required />
                <SelectField label="Project" name="project_id" options={projectOptions} placeholder="Choose" required />
                <Field label="Quantity" name="quantity" type="number" min={0.001} step="any" required />
                <TextAreaField label="Notes" name="notes" className="sm:col-span-2" rows={2} />
              </StockAction>
            )}
          </div></Section>

        {canMove && (
          <Section title="Stock actions"><div className="grid gap-3 text-sm">
              <StockAction title="Issue to a project" action={moveStock.bind(null, "issue")} submitLabel="Issue" submitIcon={<ACTION_ICONS.issue />}>
                <ProductLocation products={bulk} locations={locationOptions} />
                <SelectField label="Project" name="project_id" options={projectOptions} placeholder="Choose" required />
                <Field label="Quantity" name="quantity" type="number" min={0.001} step="any" required />
                <Field label="Person in charge (PIC)" name="pic_name" required hint="Who takes the goods to the client (D-17)." />
                <TextAreaField label="Notes" name="notes" rows={2} />
              </StockAction>
              <StockAction title="Return from a project" action={moveStock.bind(null, "return")} submitLabel="Return">
                <ProductLocation products={bulk} locations={locationOptions} />
                <SelectField label="Project" name="project_id" options={projectOptions} placeholder="Choose" required />
                <Field label="Quantity" name="quantity" type="number" min={0.001} step="any" required />
                <TextAreaField label="Notes" name="notes" className="sm:col-span-2" rows={2} />
              </StockAction>
              <StockAction title="Transfer between locations" action={moveStock.bind(null, "transfer")} submitLabel="Transfer" submitIcon={<ACTION_ICONS.transfer />}>
                <SelectField label="Product" name="product_id" options={bulk} placeholder="Choose" required />
                <Field label="Quantity" name="quantity" type="number" min={0.001} step="any" required />
                <SelectField label="From" name="location_id" options={locationOptions} placeholder="Choose" required />
                <SelectField label="To" name="to_location_id" options={locationOptions} placeholder="Choose" required />
                <TextAreaField label="Notes" name="notes" className="sm:col-span-2" rows={2} />
              </StockAction>
              <StockAction title="Adjust" action={adjustStock} submitLabel="Post adjustment">
                <SelectField label="Product" name="product_id" options={stocked} placeholder="Choose" required />
                <SelectField label="Location" name="location_id" options={locationOptions} placeholder="Choose" required />
                <SelectField label="Direction" name="direction" options={[{ value: "in", label: "In (found, counted more)" }, { value: "out", label: "Out (damaged, lost, counted less)" }]} required />
                <Field label="Quantity (bulk)" name="quantity" type="number" min={0.001} step="any" />
                <SelectField label="Reason category" name="reason_category" options={REASON_CATEGORIES} placeholder="Choose" required />
                <Field label="Reason" name="reason" required />
                <TextAreaField label="Serial numbers found (serial products, in only)" name="serials" rows={2} className="sm:col-span-2"
                  placeholder="One per line. To write off a serial unit, retire it from its asset page." />
              </StockAction>
            </div></Section>
        )}
      </div>
    </>
  );
}

function ProductLocation({ products, locations }: { products: Option[]; locations: Option[] }) {
  return (
    <>
      <SelectField label="Product" name="product_id" options={products} placeholder="Choose" required />
      <SelectField label="Location" name="location_id" options={locations} placeholder="Choose" required />
    </>
  );
}

function StockAction({ title, action, submitLabel, submitIcon, children }: {
  title: string; action: Parameters<typeof ActionForm>[0]["action"]; submitLabel: string; submitIcon?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <details className="rounded-md border px-4 py-3">
      <summary className="flex cursor-pointer items-center gap-1.5 font-medium"><ChevronRight className="size-4 shrink-0 text-muted-foreground" />{title}</summary>
      <ActionForm action={action} submitLabel={submitLabel} submitIcon={submitIcon} resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-2">
        {children}
      </ActionForm>
    </details>
  );
}
