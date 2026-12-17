import { ACTION_ICONS } from "@/components/icons";
import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import { EmptyRow } from "@/components/empty-state";
import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { ConfirmAction } from "@/components/confirm-action";
import { AuditHistory } from "@/components/audit-history";
import { DocumentsPanel } from "@/components/documents-panel";
import { Field, SelectField, TextAreaField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { Status } from "@/components/status";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Section } from "@/components/section";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { CAN, canReadCommercial, hasAnyRole, LOGISTICS_ROLES } from "@/lib/auth/permissions";
import { formatDate, formatDateTime, formatMoney, formatQuantity, todayJakarta } from "@/lib/format";
import { PAYMENT_STATE, RECEIPT_STATUS, SHIPMENT_STATUS } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { addShipmentItem, recordForwarderInvoice, removeShipmentItem, setShipmentStatus, updateShipment, updateShipmentItem } from "../actions";
import { ShipmentFields, shipmentOptions } from "../shipment-fields";

/** The record's own name in the browser tab (audit #15); RLS decides whether it is found. */
export async function generateMetadata({ params }: PageProps<"/shipments/[id]">): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("shipments").select("shipment_number").eq("id", id).maybeSingle();
  return { title: data ? `Shipment ${data.shipment_number}` : "Shipment" };
}

export default async function ShipmentPage({ params }: PageProps<"/shipments/[id]">) {
  const user = await requireRole(LOGISTICS_ROLES);
  const { id } = await params;
  const supabase = await createClient();
  const { data: s } = await supabase
    .from("shipments")
    .select("*, forwarder:vendors(id, name), previous:previous_shipment_id(id, shipment_number), creator:profiles!shipments_created_by_fkey(full_name)")
    .eq("id", id)
    .maybeSingle();
  if (!s) notFound();
  const [{ data: items }, { data: receipts }, { data: nextLegs }, options] = await Promise.all([
    supabase.from("shipment_items").select("id, purchase_order_item_id, quantity_shipped").eq("shipment_id", id).order("created_at"),
    supabase
      .from("goods_receipts")
      .select("id, receipt_number, purchase_order_id, received_at, status, receiver:profiles!goods_receipts_received_by_fkey(full_name)")
      .eq("shipment_id", id)
      .order("received_at"),
    supabase.from("shipments").select("id, shipment_number, status").eq("previous_shipment_id", id),
    shipmentOptions(supabase, id),
  ]);
  const itemIds = (items ?? []).map((i) => i.purchase_order_item_id);
  const { data: progress } = itemIds.length
    ? await supabase.from("po_line_progress").select("*").in("purchase_order_item_id", itemIds)
    : { data: [] };
  const progressOf = new Map((progress ?? []).map((p) => [p.purchase_order_item_id, p]));
  const rows = (items ?? [])
    .map((i) => ({ ...i, line: progressOf.get(i.purchase_order_item_id) }))
    .sort((a, b) => (a.line?.po_number ?? "").localeCompare(b.line?.po_number ?? "") || (a.line?.line_no ?? 0) - (b.line?.line_no ?? 0));
  const poNumberOf = new Map(rows.map((r) => [r.line?.purchase_order_id, r.line?.po_number]));

  const canManage = hasAnyRole(user.roles, CAN.manageShipments);
  const canReceive = hasAnyRole(user.roles, CAN.receiveGoods);
  const open = s.status === "planned" || s.status === "in_transit";
  const late = open && s.eta && s.eta < todayJakarta();
  const path = `/shipments/${id}`;
  // POs on this shipment that still have stocked quantity to receive.
  const receivablePos = [...new Map(
    rows.filter((r) => r.line && Number(r.line.quantity_receivable) > 0 && r.line.tracking_type !== "non_stock" && r.line.tracking_type !== "license")
      .map((r) => [r.line!.purchase_order_id, r.line!.po_number]),
  )];

  return (
    <>
      <BackLink href="/shipments">Shipments</BackLink>
      <PageHeader
        code={s.shipment_number}
        title={s.forwarder?.name ?? s.courier_or_forwarder ?? "Shipment"}
        meta={[
          s.tracking_number && `AWB ${s.tracking_number}`,
          s.etd && `ETD ${formatDate(s.etd)}`,
          s.eta && `ETA ${formatDate(s.eta)}`,
          s.delivered_at && `delivered ${formatDateTime(s.delivered_at)}`,
          `created by ${s.creator?.full_name ?? "—"}`,
        ].filter(Boolean).join(" · ")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {late && <StatusBadge tone="danger">ETA passed</StatusBadge>}
            <Status map={SHIPMENT_STATUS} value={s.status} />
            <Link href={`${path}/awb`} className={buttonVariants({ variant: "outline" })}>Draft AWB sheet</Link>
          </div>
        }
      />

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 content-start gap-10">
          <Section title="Items"><div className="grid gap-4">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>PO</TableHead>
                      <TableHead>Line</TableHead>
                      <TableHead className="text-right">Ordered</TableHead>
                      <TableHead className="text-right">On this shipment</TableHead>
                      <TableHead className="text-right">Accepted so far</TableHead>
                      {canManage && open && <TableHead />}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length === 0 && <EmptyRow colSpan={6}>No PO lines on this shipment yet.</EmptyRow>}
                    {rows.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell>{r.line && <Link href={`/purchase-orders/${r.line.purchase_order_id}`} className="hover:underline">{r.line.po_number}</Link>}</TableCell>
                        <TableCell className="whitespace-normal">
                          <span className="tabular text-muted-foreground">{r.line?.line_no}.</span> {r.line?.description}
                        </TableCell>
                        <TableCell className="tabular text-right">{formatQuantity(r.line?.quantity_ordered)} {r.line?.unit_code}</TableCell>
                        <TableCell className="tabular text-right">
                          {canManage && open ? (
                            <ActionForm action={updateShipmentItem.bind(null, id, r.id)} submitLabel="Save" submitVariant="outline" className="flex items-center justify-end gap-2">
                              <Input name="quantity_shipped" type="number" min={0.001} step="any" defaultValue={r.quantity_shipped} aria-label="Quantity on this shipment" className="w-24 text-right" />
                            </ActionForm>
                          ) : formatQuantity(r.quantity_shipped)}
                        </TableCell>
                        <TableCell className="tabular text-right">{formatQuantity(r.line?.quantity_accepted)}</TableCell>
                        {canManage && open && (
                          <TableCell className="text-right">
                            <ActionForm action={removeShipmentItem.bind(null, id, r.id)} submitLabel="Remove" submitVariant="outline" className="flex justify-end"><span /></ActionForm>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {canManage && open && <AddItem shipmentId={id} exclude={itemIds} />}
            </div></Section>

          <Section title="Receipts"><div className="grid gap-3 text-sm">
              {!receipts?.length && <p className="text-muted-foreground">Nothing received on this shipment yet.</p>}
              {!!receipts?.length && (
                <ul className="divide-y border-y">
                  {receipts.map((g) => (
                    <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <span>
                        <Link href={`/receiving/${g.id}`} className="font-medium text-primary hover:underline">{g.receipt_number}</Link>{" "}
                        <span className="text-muted-foreground">PO {poNumberOf.get(g.purchase_order_id) ?? ""} · {formatDateTime(g.received_at)} · {g.receiver?.full_name}</span>
                      </span>
                      <Status map={RECEIPT_STATUS} value={g.status} />
                    </li>
                  ))}
                </ul>
              )}
              {canReceive && s.status !== "cancelled" && receivablePos.map(([poId, poNumber]) => (
                <Link key={poId} href={`/receiving/new?po=${poId}&shipment=${id}`} className={buttonVariants({ variant: "outline", className: "justify-self-start" })}>
                  Record arrival for {poNumber}
                </Link>
              ))}
            </div></Section>

          {canReadCommercial(user.roles) && <ForwarderInvoices shipmentId={id} canRecord={user.roles.includes("procurement") && !!s.forwarder} />}
          <DocumentsPanel parentType="shipment" parentId={id} pagePath={path} canAttach={hasAnyRole(user.roles, ["procurement", "shipping", "warehouse"]) && s.status !== "cancelled"} />
        </div>

        <div className="grid min-w-0 content-start gap-10">
          {canManage && s.status !== "cancelled" && (
            <Section title="Status"><div className="flex flex-wrap gap-2">
                {s.status === "planned" && <ActionForm action={setShipmentStatus.bind(null, id, "in_transit")} submitLabel="Mark in transit" className="contents"><span /></ActionForm>}
                {open && <ActionForm action={setShipmentStatus.bind(null, id, "delivered")} submitLabel="Mark delivered" submitVariant={s.status === "planned" ? "outline" : "default"} className="contents"><span /></ActionForm>}
                {s.status === "delivered" && <ActionForm action={setShipmentStatus.bind(null, id, "in_transit")} submitLabel="Back to in transit" submitVariant="outline" className="contents"><span /></ActionForm>}
                {(receipts ?? []).every((g) => g.status === "voided") && (
                  <ConfirmAction
                    trigger="Cancel shipment…"
                    title={`Cancel ${s.shipment_number}?`}
                    consequence="A cancelled shipment cannot change again."
                    confirmLabel="Cancel shipment"
                    action={setShipmentStatus.bind(null, id, "cancelled")}
                  />
                )}
              </div></Section>
          )}
          <Section title="Legs"><div className="grid gap-1 text-sm">
              <p><span className="text-muted-foreground">Previous: </span>{s.previous ? <Link href={`/shipments/${s.previous.id}`} className="text-primary hover:underline">{s.previous.shipment_number}</Link> : "—"}</p>
              <p><span className="text-muted-foreground">Next: </span>
                {nextLegs?.length ? nextLegs.map((n, i) => <span key={n.id}>{i > 0 && ", "}<Link href={`/shipments/${n.id}`} className="text-primary hover:underline">{n.shipment_number}</Link></span>) : "—"}
              </p>
            </div></Section>
          <Section title="Details">
              {canManage && s.status !== "cancelled" ? (
                <ActionForm action={updateShipment.bind(null, id)} submitLabel="Save details">
                  <ShipmentFields value={s} {...options} />
                </ActionForm>
              ) : (
                <ShipmentFields value={s} {...options} disabled />
              )}
            </Section>
          <AuditHistory tables={["shipments", "shipment_items"]} recordId={id} />
        </div>
      </div>
    </>
  );
}

/** Lines of issued POs that are still open, for adding to the shipment. */
async function AddItem({ shipmentId, exclude }: { shipmentId: string; exclude: string[] }) {
  const supabase = await createClient();
  const { data: lines } = await supabase
    .from("po_line_progress")
    .select("purchase_order_item_id, po_number, line_no, description, unit_code, quantity_open, vendor_name")
    .eq("po_status", "issued")
    .gt("quantity_open", 0)
    .order("po_number")
    .order("line_no")
    .limit(500);
  const options = (lines ?? [])
    .filter((l) => l.purchase_order_item_id && !exclude.includes(l.purchase_order_item_id))
    .map((l) => ({
      value: l.purchase_order_item_id!,
      label: `${l.po_number} · ${l.line_no}. ${l.description} · ${formatQuantity(l.quantity_open)} ${l.unit_code} open · ${l.vendor_name}`,
    }));
  if (!options.length) return <p className="text-sm text-muted-foreground">No other open lines on issued POs.</p>;
  return (
    <details className="text-sm" open={exclude.length === 0}>
      <summary className="flex cursor-pointer items-center gap-1.5 font-medium"><ChevronRight className="size-4 shrink-0 text-muted-foreground" />Add a PO line</summary>
      <ActionForm action={addShipmentItem.bind(null, shipmentId)} submitLabel="Add line" resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-[1fr_8rem] sm:items-end">
        <SelectField label="PO line" name="purchase_order_item_id" options={options} placeholder="Choose" required />
        <Field label="Quantity" name="quantity_shipped" type="number" min={0.001} step="any" required />
      </ActionForm>
    </details>
  );
}

/** D-40, Q-9: the forwarder's invoice belongs to the shipment; its cost is not split across POs. */
async function ForwarderInvoices({ shipmentId, canRecord }: { shipmentId: string; canRecord: boolean }) {
  const supabase = await createClient();
  const [{ data: invoices }, { data: companies }, { data: currencies }] = await Promise.all([
    supabase.from("invoices").select("id, vendor_invoice_number, invoice_date, due_date, currency_code, total_amount, status").eq("shipment_id", shipmentId).order("invoice_date"),
    supabase.from("companies").select("id, code, legal_name").eq("is_active", true).order("code"),
    supabase.from("currencies").select("code, name").eq("is_active", true).order("code"),
  ]);
  const { data: balances } = await supabase.from("invoice_balances").select("invoice_id, outstanding_amount, payment_state").in("invoice_id", (invoices ?? []).map((i) => i.id));
  const balanceOf = new Map((balances ?? []).map((b) => [b.invoice_id, b]));
  return (
    <Section title="Forwarder invoices"><div className="grid gap-4 text-sm">
        {!invoices?.length ? <p className="text-muted-foreground">No forwarder invoices recorded.</p> : (
          <ul className="divide-y border-y">
            {invoices.map((i) => {
              const b = balanceOf.get(i.id);
              return (
                <li key={i.id} className={`flex flex-wrap items-center justify-between gap-2 py-2.5 ${i.status === "cancelled" ? "text-muted-foreground" : ""}`}>
                  <span>
                    <Link href={`/invoices/${i.id}`} className="font-medium text-primary hover:underline">{i.vendor_invoice_number}</Link>{" "}
                    <span className="tabular text-muted-foreground">{formatDate(i.invoice_date)} · {formatMoney(i.total_amount, i.currency_code)} · outstanding {formatMoney(b?.outstanding_amount, i.currency_code)}</span>
                  </span>
                  {b?.payment_state && <Status map={PAYMENT_STATE} value={b.payment_state} />}
                </li>
              );
            })}
          </ul>
        )}
        {canRecord && (
          <details>
            <summary className="flex cursor-pointer items-center gap-1.5 font-medium"><ChevronRight className="size-4 shrink-0 text-muted-foreground" />Record a forwarder invoice</summary>
            <ActionForm action={recordForwarderInvoice.bind(null, shipmentId)} submitLabel="Record invoice" submitIcon={<ACTION_ICONS.invoice />} className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Invoice number" name="vendor_invoice_number" required maxLength={100} />
              <SelectField label="Billed company" name="company_id" options={(companies ?? []).map((c) => ({ value: c.id, label: `${c.code} · ${c.legal_name}` }))} required />
              <SelectField label="Currency" name="currency_code" options={(currencies ?? []).map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))} defaultValue="IDR" required />
              <Field label="Invoice date" name="invoice_date" type="date" max={todayJakarta()} defaultValue={todayJakarta()} required />
              <Field label="Due date" name="due_date" type="date" />
              <Field label="Subtotal" name="subtotal" type="number" min={0} step="0.01" required />
              <Field label="Tax (VAT)" name="tax_amount" type="number" min={0} step="0.01" defaultValue={0} />
              <Field label="Other charges" name="other_charges" type="number" min={0} step="0.01" defaultValue={0} />
              <Field label="Total" name="total_amount" type="number" min={0} step="0.01" required hint="Subtotal + tax + other charges." />
              <Field label="Withholding tax" name="withholding_tax_amount" type="number" min={0} step="0.01" defaultValue={0} />
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="forwarder-invoice-file">Invoice file</Label>
                <Input id="forwarder-invoice-file" type="file" name="file" accept=".pdf,.jpg,.jpeg,.png" />
              </div>
              <TextAreaField label="Notes" name="notes" className="sm:col-span-2" />
            </ActionForm>
          </details>
        )}
      </div></Section>
  );
}
