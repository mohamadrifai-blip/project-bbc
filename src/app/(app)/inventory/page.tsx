import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Field, SelectField, TextAreaField, type Option } from "@/components/form-fields";
import { ilike, ListToolbar, param } from "@/components/list-toolbar";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireUser } from "@/lib/auth/current-user";
import { CAN, hasAnyRole } from "@/lib/auth/permissions";
import { formatDateTime, formatQuantity } from "@/lib/format";
import { REASON_CATEGORIES } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { adjustStock, moveStock, releaseReservation, reserveStock } from "./actions";

export const metadata = { title: "Stock on hand · Procurement Hub" };

const LOW = [{ value: "low", label: "Low stock only" }];

export default async function StockPage({ searchParams }: PageProps<"/inventory">) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = param(sp.q);
  const location = param(sp.location);
  const low = param(sp.low);
  const supabase = await createClient();
  let query = supabase.from("stock_on_hand").select("*").order("product_name").order("location_code").limit(500);
  if (q) query = query.or(`product_name.ilike.${ilike(q)},sku.ilike.${ilike(q)}`);
  if (location) query = query.eq("location_id", location);
  if (low) query = query.eq("low_stock", true);
  const [{ data: rows }, { data: locations }, { data: products }, { data: projects }, { data: reservations }] = await Promise.all([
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
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Location</TableHead>
              <TableHead className="text-right">On hand</TableHead>
              <TableHead className="text-right">Reserved</TableHead>
              <TableHead className="text-right">Available</TableHead>
              <TableHead className="text-right">Minimum</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!rows?.length && <TableRow><TableCell colSpan={6} className="text-muted-foreground">No stock matches.</TableCell></TableRow>}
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
                <TableCell className="tabular text-right">
                  {r.minimum_stock == null ? "—" : formatQuantity(r.minimum_stock)} {r.low_stock && <StatusBadge tone="warning">Low</StatusBadge>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Reservations</CardTitle></CardHeader>
          <CardContent className="grid gap-4 text-sm">
            {!reservations?.length ? <p className="text-muted-foreground">No active reservations.</p> : (
              <ul className="divide-y rounded-md border">
                {reservations.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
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
          </CardContent>
        </Card>

        {canMove && (
          <Card>
            <CardHeader><CardTitle>Stock actions</CardTitle></CardHeader>
            <CardContent className="grid gap-3 text-sm">
              <StockAction title="Issue to a project" action={moveStock.bind(null, "issue")} submitLabel="Issue">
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
              <StockAction title="Transfer between locations" action={moveStock.bind(null, "transfer")} submitLabel="Transfer">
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
            </CardContent>
          </Card>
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

function StockAction({ title, action, submitLabel, children }: {
  title: string; action: Parameters<typeof ActionForm>[0]["action"]; submitLabel: string; children: React.ReactNode;
}) {
  return (
    <details className="rounded-md border px-3 py-2">
      <summary className="cursor-pointer font-medium">{title}</summary>
      <ActionForm action={action} submitLabel={submitLabel} resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-2">
        {children}
      </ActionForm>
    </details>
  );
}
