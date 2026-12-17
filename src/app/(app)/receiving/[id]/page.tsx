import { ACTION_ICONS } from "@/components/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AuditHistory } from "@/components/audit-history";
import { DocumentsPanel } from "@/components/documents-panel";
import { NativeSelect } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { Status } from "@/components/status";
import { Section } from "@/components/section";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { CAN, hasAnyRole, LOGISTICS_ROLES } from "@/lib/auth/permissions";
import { formatDateTime, formatQuantity } from "@/lib/format";
import { CONDITIONS, labelOf, RECEIPT_STATUS, TRACKING_TYPES } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { completeInspection, voidReceipt } from "../actions";

/** The record's own name in the browser tab (audit #15); RLS decides whether it is found. */
export async function generateMetadata({ params }: PageProps<"/receiving/[id]">): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("goods_receipts").select("receipt_number").eq("id", id).maybeSingle();
  return { title: data ? `Receipt ${data.receipt_number}` : "Receipt" };
}

const STOCKED = ["bulk", "serial"];

export default async function ReceiptPage({ params }: PageProps<"/receiving/[id]">) {
  const user = await requireRole(LOGISTICS_ROLES);
  const { id } = await params;
  const supabase = await createClient();
  const { data: g } = await supabase
    .from("goods_receipts")
    .select(
      "*, shipments(id, shipment_number), receiver:profiles!goods_receipts_received_by_fkey(full_name), inspector:profiles!goods_receipts_inspected_by_fkey(full_name), voider:profiles!goods_receipts_voided_by_fkey(full_name), goods_receipt_items(*, inventory_locations(code, name))",
    )
    .eq("id", id)
    .maybeSingle();
  if (!g) notFound();
  const [{ data: lines }, { data: locations }, { data: assets }] = await Promise.all([
    supabase.from("po_tracking").select("*").eq("purchase_order_id", g.purchase_order_id).order("line_no"),
    supabase.from("inventory_locations").select("id, code, name").eq("is_active", true).order("code"),
    supabase.from("assets").select("id, serial_number, goods_receipt_item_id, status").in("goods_receipt_item_id", g.goods_receipt_items.map((i) => i.id)).order("serial_number"),
  ]);
  const lineOf = new Map((lines ?? []).map((l) => [l.purchase_order_item_id, l]));
  const items = g.goods_receipt_items
    .map((i) => ({ ...i, line: lineOf.get(i.purchase_order_item_id) }))
    .sort((a, b) => (a.line?.line_no ?? 0) - (b.line?.line_no ?? 0));
  const head = lines?.[0];
  const service = g.receipt_type === "service_acceptance";
  const canInspect = g.status === "pending_inspection" && hasAnyRole(user.roles, CAN.receiveGoods);
  const canVoid = g.status !== "voided" && hasAnyRole(user.roles, service ? CAN.acceptServices : CAN.receiveGoods);
  const locationOptions = (locations ?? []).map((l) => ({ value: l.id, label: `${l.code} · ${l.name}` }));
  const path = `/receiving/${id}`;

  return (
    <>
      <BackLink href="/receiving">Receiving</BackLink>
      <PageHeader
        code={g.receipt_number}
        title={service ? "Service acceptance" : "Receipt"}
        meta={
          <>
            PO <Link href={`/purchase-orders/${g.purchase_order_id}`} className="text-primary hover:underline">{head?.po_number}</Link> · {head?.vendor_name}
            {g.shipments && <> · shipment <Link href={`/shipments/${g.shipments.id}`} className="text-primary hover:underline">{g.shipments.shipment_number}</Link></>}
            {` · ${service ? "accepted" : "arrived"} ${formatDateTime(g.received_at)}, received by ${g.receiver?.full_name ?? "—"}`}
            {g.inspected_at && !service && ` · inspected ${formatDateTime(g.inspected_at)} by ${g.inspector?.full_name ?? "—"}`}
          </>
        }
        actions={<Status map={RECEIPT_STATUS} value={g.status} />}
      />
      {g.status === "voided" && <p className="mb-6 text-sm text-tone-danger-fg">Voided by {g.voider?.full_name} {formatDateTime(g.voided_at)}: {g.void_reason}</p>}
      {g.notes && <p className="mb-6 max-w-3xl whitespace-pre-line text-sm text-muted-foreground">{g.notes}</p>}

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 content-start gap-10">
          {canInspect ? (
            <Section title="Complete inspection">
                <ActionForm action={completeInspection.bind(null, id)} submitLabel="Complete inspection and post stock" submitIcon={<ACTION_ICONS.inspect />} className="grid gap-4">
                  <p className="text-sm text-muted-foreground">
                    Accepted quantity goes into stock at the chosen location; rejected quantity stays open on the PO. For serial products, paste the vendor serials,
                    one per line, or leave the box empty and the system generates them (D-19).
                  </p>
                  {items.map((i) => {
                    const serial = i.line?.tracking_type === "serial";
                    return (
                      <fieldset key={i.id} className="grid gap-3 rounded-md border p-4 sm:grid-cols-2">
                        <input type="hidden" name="line" value={i.id} />
                        <legend className="px-1 text-sm font-medium">
                          {i.line?.line_no}. {i.line?.description}{" "}
                          <span className="font-normal text-muted-foreground">· {formatQuantity(i.quantity_received)} {i.line?.unit_code} arrived · {labelOf(TRACKING_TYPES, i.line?.tracking_type ?? null)}</span>
                        </legend>
                        <label className="grid gap-1.5 text-sm">
                          Accepted
                          <Input name={`${i.id}.accepted`} type="number" min={0} max={Number(i.quantity_received)} step={serial ? 1 : "any"} defaultValue={Number(i.quantity_received)} required />
                        </label>
                        <label className="grid gap-1.5 text-sm">
                          Rejected
                          <Input name={`${i.id}.rejected`} type="number" min={0} max={Number(i.quantity_received)} step={serial ? 1 : "any"} defaultValue={0} />
                        </label>
                        {STOCKED.includes(i.line?.tracking_type ?? "") && (
                          <label className="grid gap-1.5 text-sm">
                            Location
                            <NativeSelect name={`${i.id}.location_id`} options={locationOptions} placeholder="Choose" defaultValue={locationOptions.length === 1 ? locationOptions[0].value : ""} />
                          </label>
                        )}
                        <label className="grid gap-1.5 text-sm">
                          Condition
                          <NativeSelect name={`${i.id}.condition`} options={CONDITIONS} defaultValue="good" />
                        </label>
                        {serial && (
                          <label className="grid gap-1.5 text-sm sm:col-span-2">
                            Vendor serial numbers
                            <textarea
                              name={`${i.id}.serials`}
                              rows={Math.min(8, Math.max(2, Number(i.quantity_received)))}
                              placeholder="One per line. Leave empty to generate."
                              className="w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                            />
                          </label>
                        )}
                        <label className="grid gap-1.5 text-sm sm:col-span-2">
                          Notes
                          <Input name={`${i.id}.notes`} placeholder="Damage, wrong item, missing accessories" />
                        </label>
                      </fieldset>
                    );
                  })}
                </ActionForm>
              </Section>
          ) : (
            <Section title="Lines">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10">#</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead className="text-right">{service ? "Accepted" : "Arrived"}</TableHead>
                        {!service && <TableHead className="text-right">Accepted</TableHead>}
                        {!service && <TableHead className="text-right">Rejected</TableHead>}
                        {!service && <TableHead>Location</TableHead>}
                        {!service && <TableHead>Condition</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((i) => (
                        <TableRow key={i.id}>
                          <TableCell className="tabular text-muted-foreground">{i.line?.line_no}</TableCell>
                          <TableCell className="whitespace-normal">
                            <span className="font-medium">{i.line?.description}</span>
                            {i.notes && <span className="block text-xs text-muted-foreground">{i.notes}</span>}
                            {(assets ?? []).some((a) => a.goods_receipt_item_id === i.id) && (
                              <span className="mt-1 flex flex-wrap gap-x-2 text-xs">
                                {(assets ?? []).filter((a) => a.goods_receipt_item_id === i.id).map((a) => (
                                  <Link key={a.id} href={`/assets/${a.id}`} className={`font-mono hover:underline ${a.status === "retired" ? "text-muted-foreground line-through" : "text-primary"}`}>{a.serial_number}</Link>
                                ))}
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="tabular text-right">{formatQuantity(i.quantity_received)} {i.line?.unit_code}</TableCell>
                          {!service && <TableCell className="tabular text-right">{i.quantity_accepted == null ? "—" : formatQuantity(i.quantity_accepted)}</TableCell>}
                          {!service && <TableCell className="tabular text-right">{i.quantity_rejected == null ? "—" : formatQuantity(i.quantity_rejected)}</TableCell>}
                          {!service && <TableCell>{i.inventory_locations?.code ?? "—"}</TableCell>}
                          {!service && <TableCell>{i.quantity_accepted == null ? "—" : labelOf(CONDITIONS, i.condition)}</TableCell>}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                {g.status === "pending_inspection" && <p className="mt-2 text-xs text-muted-foreground">Awaiting inspection by Warehouse. No stock exists yet.</p>}
              </Section>
          )}
          <DocumentsPanel parentType="goods_receipt" parentId={id} pagePath={path} canAttach={hasAnyRole(user.roles, ["procurement", "warehouse"]) && g.status !== "voided"} />
        </div>
        <div className="grid min-w-0 content-start gap-10">
          {canVoid && (
            <Section title="Void receipt">
                <ActionForm action={voidReceipt.bind(null, id)} submitLabel="Void receipt" submitVariant="destructive" className="grid gap-2 text-sm">
                  <p className="text-muted-foreground">
                    For a wrong record. {g.status === "posted" && !service ? "Its stock is taken back out, so it must still be in the warehouse; its assets are retired." : "The quantity becomes open on the PO again."}
                  </p>
                  <Input name="reason" placeholder="Reason" aria-label="Reason for voiding" required />
                </ActionForm>
              </Section>
          )}
          <AuditHistory tables={["goods_receipts", "goods_receipt_items"]} recordId={id} />
        </div>
      </div>
    </>
  );
}
