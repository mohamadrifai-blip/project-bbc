import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AuditHistory } from "@/components/audit-history";
import { DocumentsPanel } from "@/components/documents-panel";
import { Field, SelectField, TextAreaField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { Status } from "@/components/status";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/current-user";
import { CAN, hasAnyRole } from "@/lib/auth/permissions";
import { formatDate, formatDateTime, formatQuantity } from "@/lib/format";
import { ASSET_STATUS, labelOf, MOVEMENT_TYPES, OWNERSHIP, REASON_CATEGORIES } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { moveAsset, updateAsset } from "../../inventory/actions";

export const metadata = { title: "Asset · Procurement Hub" };

const IN_WAREHOUSE = ["in_stock", "allocated", "in_repair"];

export default async function AssetPage({ params }: PageProps<"/assets/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const supabase = await createClient();
  const { data: a } = await supabase
    .from("assets")
    .select("*, products(id, name, sku), inventory_locations(id, code, name), projects(id, project_code, name), goods_receipt_items(goods_receipt_id, goods_receipts(receipt_number))")
    .eq("id", id)
    .maybeSingle();
  if (!a) notFound();
  const [{ data: movements }, { data: locations }, { data: projects }, { data: po }] = await Promise.all([
    supabase
      .from("stock_movements")
      .select("id, movement_type, quantity_delta, movement_date, pic_name, reason, notes, inventory_locations(code), projects(project_code), creator:profiles!stock_movements_created_by_fkey(full_name)")
      .eq("asset_id", id)
      .order("movement_date", { ascending: false }),
    supabase.from("inventory_locations").select("id, code, name").eq("is_active", true).order("code"),
    supabase.from("projects").select("id, project_code, name").not("status", "in", "(completed,cancelled)").order("project_code"),
    a.purchase_order_item_id
      ? supabase.from("po_tracking").select("purchase_order_id, po_number, vendor_name").eq("purchase_order_item_id", a.purchase_order_item_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const locationOptions = (locations ?? []).map((l) => ({ value: l.id, label: `${l.code} · ${l.name}` }));
  const projectOptions = (projects ?? []).map((p) => ({ value: p.id, label: `${p.project_code} · ${p.name}` }));
  const inWarehouse = IN_WAREHOUSE.includes(a.status);
  const canMove = hasAnyRole(user.roles, CAN.moveStock);
  const canEdit = hasAnyRole(user.roles, CAN.editAssets) && inWarehouse;
  const receipt = a.goods_receipt_items;

  return (
    <>
      <Link href="/assets" className="text-sm text-muted-foreground hover:underline">← Assets</Link>
      <PageHeader
        title={`${a.products?.name} · ${a.serial_number}`}
        description={[
          `${a.serial_source === "vendor" ? "Vendor" : "Generated"} serial`,
          labelOf(OWNERSHIP, a.ownership),
          a.asset_tag && `tag ${a.asset_tag}`,
          a.received_at && `received ${formatDate(a.received_at)}`,
        ].filter(Boolean).join(" · ")}
        actions={<Status map={ASSET_STATUS} value={a.status} />}
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        <div className="grid min-w-0 gap-6">
          <Card>
            <CardHeader><CardTitle>Overview</CardTitle></CardHeader>
            <CardContent>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <Fact label="Location">{a.inventory_locations ? `${a.inventory_locations.code} · ${a.inventory_locations.name}` : "—"}</Fact>
                <Fact label="Project">{a.projects ? <Link href={`/projects/${a.projects.id}`} className="text-primary hover:underline">{a.projects.project_code} · {a.projects.name}</Link> : "—"}</Fact>
                <Fact label="Purchase order">{po ? <Link href={`/purchase-orders/${po.purchase_order_id}`} className="text-primary hover:underline">{po.po_number} · {po.vendor_name}</Link> : "—"}</Fact>
                <Fact label="Receipt">{receipt ? <Link href={`/receiving/${receipt.goods_receipt_id}`} className="text-primary hover:underline">{receipt.goods_receipts?.receipt_number}</Link> : "Stock adjustment"}</Fact>
                <Fact label="Condition">{a.condition ?? "—"}</Fact>
                <Fact label="Notes">{a.notes ? <span className="whitespace-pre-line">{a.notes}</span> : "—"}</Fact>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Movements</CardTitle></CardHeader>
            <CardContent>
              {!movements?.length ? <p className="text-sm text-muted-foreground">No movements.</p> : (
                <ul className="divide-y rounded-md border text-sm">
                  {movements.map((m) => (
                    <li key={m.id} className="flex flex-wrap justify-between gap-2 px-3 py-2">
                      <span>
                        <span className="font-medium">{labelOf(MOVEMENT_TYPES, m.movement_type)}</span>{" "}
                        <span className="tabular">{Number(m.quantity_delta) > 0 ? "+" : ""}{formatQuantity(m.quantity_delta)}</span>{" "}
                        <span className="text-muted-foreground">
                          at {m.inventory_locations?.code}{m.projects && ` · ${m.projects.project_code}`}{m.pic_name && ` · PIC ${m.pic_name}`}{m.reason && ` · ${m.reason}`}
                        </span>
                      </span>
                      <span className="tabular text-xs text-muted-foreground">{formatDateTime(m.movement_date)} · {m.creator?.full_name}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <DocumentsPanel parentType="asset" parentId={id} pagePath={`/assets/${id}`} canAttach={hasAnyRole(user.roles, ["procurement", "warehouse"])} />
        </div>

        <div className="grid content-start gap-6">
          {canMove && a.status !== "retired" && (
            <Card>
              <CardHeader><CardTitle>Stock actions</CardTitle></CardHeader>
              <CardContent className="grid gap-3 text-sm">
                {a.status === "deployed" ? (
                  <ActionForm action={moveAsset.bind(null, id, "return")} submitLabel="Return to stock" className="grid gap-3">
                    <p className="text-muted-foreground">Back from {a.projects?.project_code}.</p>
                    <SelectField label="Return to location" name="location_id" options={locationOptions} placeholder="Choose" required />
                    <TextAreaField label="Notes" name="notes" rows={2} />
                  </ActionForm>
                ) : (
                  <>
                    <details open className="rounded-md border px-3 py-2">
                      <summary className="cursor-pointer font-medium">Issue to a project</summary>
                      <ActionForm action={moveAsset.bind(null, id, "issue")} submitLabel="Issue" className="mt-3 grid gap-3">
                        <SelectField label="Project" name="project_id" options={projectOptions} placeholder="Choose" defaultValue={a.project_id ?? ""} required />
                        <Field label="Person in charge (PIC)" name="pic_name" required hint="Who takes it to the client (D-17)." />
                        <TextAreaField label="Notes" name="notes" rows={2} />
                      </ActionForm>
                    </details>
                    <details className="rounded-md border px-3 py-2">
                      <summary className="cursor-pointer font-medium">Transfer</summary>
                      <ActionForm action={moveAsset.bind(null, id, "transfer")} submitLabel="Transfer" className="mt-3 grid gap-3">
                        <SelectField label="To location" name="location_id" options={locationOptions.filter((l) => l.value !== a.location_id)} placeholder="Choose" required />
                        <TextAreaField label="Notes" name="notes" rows={2} />
                      </ActionForm>
                    </details>
                    <details className="rounded-md border px-3 py-2">
                      <summary className="cursor-pointer font-medium">Write off (retire)</summary>
                      <ActionForm action={moveAsset.bind(null, id, "retire")} submitLabel="Write off" submitVariant="destructive" className="mt-3 grid gap-3">
                        <SelectField label="Reason category" name="reason_category" options={REASON_CATEGORIES} placeholder="Choose" required />
                        <Field label="Reason" name="reason" required />
                      </ActionForm>
                    </details>
                  </>
                )}
              </CardContent>
            </Card>
          )}
          {canEdit && (
            <Card>
              <CardHeader><CardTitle>Details</CardTitle></CardHeader>
              <CardContent>
                <ActionForm action={updateAsset.bind(null, id)} submitLabel="Save" className="grid gap-3 text-sm">
                  <Field label="Asset tag" name="asset_tag" defaultValue={a.asset_tag ?? ""} maxLength={60} />
                  <SelectField label="Ownership" name="ownership" options={OWNERSHIP} defaultValue={a.ownership} />
                  <SelectField
                    label="Status"
                    name="status"
                    options={IN_WAREHOUSE.map((s) => ({ value: s, label: ASSET_STATUS[s].label }))}
                    defaultValue={a.status}
                  />
                  <SelectField label="Allocated to project" name="project_id" options={projectOptions} defaultValue={a.project_id ?? ""} placeholder="None" />
                  <Field label="Condition" name="condition" defaultValue={a.condition ?? ""} />
                  <TextAreaField label="Notes" name="notes" defaultValue={a.notes ?? ""} />
                </ActionForm>
              </CardContent>
            </Card>
          )}
          <AuditHistory tables={["assets"]} recordId={id} />
        </div>
      </div>
    </>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
