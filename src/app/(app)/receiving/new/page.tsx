import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Field, SelectField, TextAreaField } from "@/components/form-fields";
import { param } from "@/components/list-toolbar";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { CAN } from "@/lib/auth/permissions";
import { formatQuantity, toJakartaInput } from "@/lib/format";
import { labelOf, TRACKING_TYPES } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { recordArrival } from "../actions";

export const metadata = { title: "Record arrival · Procurement Hub" };

const SERVICE_TYPES = ["non_stock", "license"];

/** Step 1 of receiving (D-18). Warehouse counts stocked lines; Procurement accepts services (BR-43). */
export default async function RecordArrivalPage({ searchParams }: PageProps<"/receiving/new">) {
  const sp = await searchParams;
  const service = param(sp.type) === "service";
  const user = await requireRole(service ? CAN.acceptServices : CAN.receiveGoods);
  const poId = param(sp.po);
  const supabase = await createClient();
  const forType = (l: { tracking_type: string | null }) => SERVICE_TYPES.includes(l.tracking_type ?? "") === service;

  if (!poId) {
    const { data: lines } = await supabase
      .from("po_line_progress")
      .select("purchase_order_id, po_number, vendor_name, tracking_type, quantity_receivable, line_no")
      .eq("po_status", "issued")
      .gt("quantity_receivable", 0)
      .order("po_number")
      .limit(1000);
    const pos = [...new Map((lines ?? []).filter(forType).map((l) => [l.purchase_order_id, l])).values()];
    return (
      <>
        <Link href="/receiving" className="text-sm text-muted-foreground hover:underline">← Receiving</Link>
        <PageHeader title={service ? "Accept a service" : "Record arrival"} description="Choose the purchase order. To receive a shipment, open it and record the arrival per PO." />
        <Card className="max-w-3xl">
          <CardContent>
            {!pos.length ? <p className="text-sm text-muted-foreground">No issued purchase order has {service ? "services" : "goods"} left to receive.</p> : (
              <ul className="divide-y rounded-md border text-sm">
                {pos.map((p) => (
                  <li key={p.purchase_order_id}>
                    <Link href={`/receiving/new?po=${p.purchase_order_id}${service ? "&type=service" : ""}`} className="flex justify-between gap-4 px-3 py-2 hover:bg-muted/50">
                      <span className="font-medium text-primary">{p.po_number}</span>
                      <span className="text-muted-foreground">{p.vendor_name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </>
    );
  }

  const [{ data: allLines }, { data: people }, { data: shipmentItems }] = await Promise.all([
    supabase.from("po_line_progress").select("*").eq("purchase_order_id", poId).order("line_no"),
    supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name"),
    supabase.from("po_tracking").select("purchase_order_item_id").eq("purchase_order_id", poId),
  ]);
  const head = allLines?.[0];
  if (!head) notFound();
  const lines = (allLines ?? []).filter((l) => forType(l) && Number(l.quantity_receivable) > 0);
  const { data: carrying } = await supabase
    .from("shipment_items")
    .select("shipments(id, shipment_number, tracking_number, status)")
    .in("purchase_order_item_id", (shipmentItems ?? []).map((i) => i.purchase_order_item_id ?? ""));
  const shipments = [...new Map((carrying ?? []).flatMap((c) => (c.shipments && c.shipments.status !== "cancelled" ? [[c.shipments.id, c.shipments]] : []))).values()];
  const shipmentId = param(sp.shipment);

  return (
    <>
      <Link href={`/purchase-orders/${poId}`} className="text-sm text-muted-foreground hover:underline">← PO {head.po_number}</Link>
      <PageHeader
        title={service ? `Accept services on ${head.po_number}` : `Record arrival on ${head.po_number}`}
        description={service
          ? `${head.vendor_name}. A service acceptance is posted at once and creates no stock.`
          : `${head.vendor_name}. Count what arrived; the receipt then waits for inspection. Lines are pre-filled with the quantity still to receive.`}
      />
      {head.po_status !== "issued" ? <p className="text-sm text-muted-foreground">Only an issued purchase order can be received.</p> : !lines.length ? (
        <p className="text-sm text-muted-foreground">Nothing is left to {service ? "accept" : "receive"} on this purchase order.</p>
      ) : (
        <ActionForm action={recordArrival.bind(null, poId, service ? "service_acceptance" : "warehouse")} submitLabel={service ? "Accept services" : "Record arrival"} className="grid max-w-5xl gap-6">
          <Card>
            <CardHeader><CardTitle>Lines</CardTitle></CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">#</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Ordered</TableHead>
                      <TableHead className="text-right">Still to receive</TableHead>
                      <TableHead className="w-36 text-right">{service ? "Accepted now" : "Arrived now"}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lines.map((l) => (
                      <TableRow key={l.purchase_order_item_id}>
                        <TableCell className="tabular text-muted-foreground">{l.line_no}</TableCell>
                        <TableCell className="whitespace-normal font-medium">{l.description}</TableCell>
                        <TableCell>{labelOf(TRACKING_TYPES, l.tracking_type)}</TableCell>
                        <TableCell className="tabular text-right">{formatQuantity(l.quantity_ordered)} {l.unit_code}</TableCell>
                        <TableCell className="tabular text-right">{formatQuantity(l.quantity_receivable)}</TableCell>
                        <TableCell>
                          <Input
                            name={`qty.${l.purchase_order_item_id}`}
                            type="number"
                            min={0}
                            max={Number(l.quantity_receivable)}
                            step={l.tracking_type === "serial" ? 1 : "any"}
                            defaultValue={Number(l.quantity_receivable)}
                            aria-label={`Quantity received, line ${l.line_no}`}
                            className="text-right"
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Set a line to 0 if it did not arrive.</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Arrival</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label={service ? "Accepted at" : "Arrived at"} name="received_at" type="datetime-local" defaultValue={toJakartaInput()} max={toJakartaInput()} required />
              <SelectField label="Received by" name="received_by" options={(people ?? []).map((p) => ({ value: p.id, label: p.full_name }))} defaultValue={user.id} />
              {!service && (
                <SelectField
                  label="Shipment"
                  name="shipment_id"
                  options={shipments.map((s) => ({ value: s.id, label: s.tracking_number ? `${s.shipment_number} · ${s.tracking_number}` : s.shipment_number }))}
                  defaultValue={shipmentId}
                  placeholder="Not on a recorded shipment"
                />
              )}
              <TextAreaField label="Notes" name="notes" className="sm:col-span-2" placeholder={service ? "What was delivered and accepted" : "Delivery note number, packaging condition"} />
            </CardContent>
          </Card>
        </ActionForm>
      )}
    </>
  );
}
