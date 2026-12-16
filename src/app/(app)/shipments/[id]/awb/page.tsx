import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/current-user";
import { LOGISTICS_ROLES } from "@/lib/auth/permissions";
import { formatDate, formatQuantity } from "@/lib/format";
import { labelOf, TRANSPORT_MODES } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Draft AWB · Procurement Hub" };

/** A print-styled sheet of the draft AWB data, to send to the forwarder (IA §4.9). The forwarder issues the real AWB. */
export default async function DraftAwbPage({ params }: PageProps<"/shipments/[id]/awb">) {
  await requireRole(LOGISTICS_ROLES);
  const { id } = await params;
  const supabase = await createClient();
  const { data: s } = await supabase.from("shipments").select("*, forwarder:vendors(name)").eq("id", id).maybeSingle();
  if (!s) notFound();
  const { data: items } = await supabase.from("shipment_items").select("purchase_order_item_id, quantity_shipped").eq("shipment_id", id);
  const { data: lines } = items?.length
    ? await supabase.from("po_tracking").select("purchase_order_item_id, po_number, line_no, description, unit_code").in("purchase_order_item_id", items.map((i) => i.purchase_order_item_id))
    : { data: [] };
  const lineOf = new Map((lines ?? []).map((l) => [l.purchase_order_item_id, l]));

  const facts: [string, string | null][] = [
    ["Shipper", s.shipper_name],
    ["Consignee", s.consignee_name],
    ["Notify party", s.notify_party],
    ["Forwarder", s.forwarder?.name ?? s.courier_or_forwarder],
    ["Mode", labelOf(TRANSPORT_MODES, s.transport_mode)],
    ["Origin", s.origin],
    ["Destination", s.destination],
    ["Port of loading", s.port_of_loading],
    ["Port of discharge", s.port_of_discharge],
    ["Target ship date", s.target_ship_date && formatDate(s.target_ship_date)],
    ["Freight terms", s.freight_terms],
    ["HS code", s.hs_code],
    ["Pieces", s.pieces?.toString() ?? null],
    ["Gross weight", s.gross_weight_kg != null ? `${s.gross_weight_kg} kg` : null],
    ["Chargeable weight", s.chargeable_weight_kg != null ? `${s.chargeable_weight_kg} kg` : null],
    ["Dimensions", s.dimensions],
    ["Client contract", [s.client_contract_number, s.client_contract_date && formatDate(s.client_contract_date)].filter(Boolean).join(" · ") || null],
  ];

  return (
    <div className="mx-auto max-w-3xl print:max-w-none">
      <div className="mb-6 flex items-center justify-between print:hidden">
        <Link href={`/shipments/${id}`} className="text-sm text-muted-foreground hover:underline">← Shipment {s.shipment_number}</Link>
        <p className="text-sm text-muted-foreground">Use your browser&apos;s Print to save or send this sheet.</p>
      </div>
      <article className="rounded-lg border bg-card p-8 text-sm print:border-0 print:p-0">
        <header className="mb-6 flex items-start justify-between gap-4 border-b pb-4">
          <div>
            <h1 className="text-xl font-semibold">Draft air waybill</h1>
            <p className="text-muted-foreground">For the forwarder to issue the AWB. Not a transport document.</p>
          </div>
          <p className="tabular text-right font-medium">{s.shipment_number}</p>
        </header>
        <dl className="grid grid-cols-2 gap-x-8 gap-y-3">
          {facts.map(([label, value]) => (
            <div key={label} className={label === "Shipper" || label === "Consignee" || label === "Notify party" ? "col-span-2 sm:col-span-1" : undefined}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="whitespace-pre-line">{value || "—"}</dd>
            </div>
          ))}
        </dl>
        <section className="mt-6 border-t pt-4">
          <h2 className="mb-2 font-medium">Goods</h2>
          {s.goods_description && <p className="mb-3 whitespace-pre-line">{s.goods_description}</p>}
          <table className="w-full text-left">
            <thead className="text-xs text-muted-foreground">
              <tr><th className="py-1 font-normal">PO</th><th className="py-1 font-normal">Description</th><th className="py-1 text-right font-normal">Quantity</th></tr>
            </thead>
            <tbody>
              {(items ?? []).map((i) => {
                const l = lineOf.get(i.purchase_order_item_id);
                return (
                  <tr key={i.purchase_order_item_id} className="border-t">
                    <td className="tabular py-1">{l?.po_number}</td>
                    <td className="py-1">{l?.description}</td>
                    <td className="tabular py-1 text-right">{formatQuantity(i.quantity_shipped)} {l?.unit_code}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </article>
    </div>
  );
}
