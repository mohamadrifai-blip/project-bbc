import { Field, SelectField, TextAreaField, type Option } from "@/components/form-fields";
import type { Database } from "@/lib/supabase/database.types";
import type { createClient } from "@/lib/supabase/server";
import { FREIGHT_TERMS, TRANSPORT_MODES } from "@/lib/status";

type Shipment = Database["public"]["Tables"]["shipments"]["Row"];

/** Shipment details: the forwarder's data first, then the draft-AWB data sent to the forwarder (IA §4.9). */
export function ShipmentFields({ value, forwarders, shipments, disabled }: { value?: Shipment; forwarders: Option[]; shipments: Option[]; disabled?: boolean }) {
  const v = (k: keyof Shipment) => (value?.[k] ?? "") as string | number;
  return (
    <fieldset disabled={disabled} className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Forwarder" name="forwarder_vendor_id" options={forwarders} defaultValue={v("forwarder_vendor_id")} placeholder="Not chosen yet" />
        <Field label="Courier or forwarder (if not a vendor)" name="courier_or_forwarder" defaultValue={v("courier_or_forwarder")} maxLength={200} />
        <Field label="AWB / tracking number" name="tracking_number" defaultValue={v("tracking_number")} maxLength={100} hint="The forwarder's AWB or BL number, once issued." />
        <SelectField label="Mode" name="transport_mode" options={TRANSPORT_MODES} defaultValue={v("transport_mode")} placeholder="Not set" />
        <Field label="Carrier" name="carrier" defaultValue={v("carrier")} maxLength={200} />
        <Field label="Flight or vessel" name="flight_or_vessel" defaultValue={v("flight_or_vessel")} maxLength={100} />
        <Field label="Origin" name="origin" defaultValue={v("origin")} maxLength={200} />
        <Field label="Destination" name="destination" defaultValue={v("destination")} maxLength={200} />
        <Field label="Port of loading" name="port_of_loading" defaultValue={v("port_of_loading")} maxLength={100} />
        <Field label="Port of discharge" name="port_of_discharge" defaultValue={v("port_of_discharge")} maxLength={100} />
        <Field label="ETD" name="etd" type="date" defaultValue={v("etd")} />
        <Field label="ETA" name="eta" type="date" defaultValue={v("eta")} />
        <SelectField label="Previous leg" name="previous_shipment_id" options={shipments} defaultValue={v("previous_shipment_id")} placeholder="None"
          className="sm:col-span-2" />
      </div>
      <div className="grid gap-4 border-t pt-6 sm:grid-cols-2">
        <p className="text-sm font-medium sm:col-span-2">Draft AWB data</p>
        <TextAreaField label="Shipper" name="shipper_name" defaultValue={v("shipper_name")} maxLength={500} rows={2} />
        <TextAreaField label="Consignee" name="consignee_name" defaultValue={v("consignee_name")} maxLength={500} rows={2} />
        <TextAreaField label="Notify party" name="notify_party" defaultValue={v("notify_party")} maxLength={500} rows={2} />
        <TextAreaField label="Goods description" name="goods_description" defaultValue={v("goods_description")} rows={2} />
        <Field label="HS code" name="hs_code" defaultValue={v("hs_code")} maxLength={50} />
        <SelectField label="Freight terms" name="freight_terms" options={FREIGHT_TERMS} defaultValue={v("freight_terms")} placeholder="Not set" />
        <Field label="Pieces" name="pieces" type="number" min={1} step={1} defaultValue={v("pieces")} />
        <Field label="Dimensions" name="dimensions" defaultValue={v("dimensions")} maxLength={200} />
        <Field label="Gross weight (kg)" name="gross_weight_kg" type="number" min={0} step="0.01" defaultValue={v("gross_weight_kg")} />
        <Field label="Chargeable weight (kg)" name="chargeable_weight_kg" type="number" min={0} step="0.01" defaultValue={v("chargeable_weight_kg")} />
        <Field label="Client contract number" name="client_contract_number" defaultValue={v("client_contract_number")} maxLength={100} />
        <Field label="Client contract date" name="client_contract_date" type="date" defaultValue={v("client_contract_date")} />
        <Field label="Target ship date" name="target_ship_date" type="date" defaultValue={v("target_ship_date")} />
      </div>
      <TextAreaField label="Notes" name="notes" defaultValue={v("notes")} />
    </fieldset>
  );
}

export async function shipmentOptions(supabase: Awaited<ReturnType<typeof createClient>>, exceptId?: string) {
  const [{ data: forwarders }, { data: shipments }] = await Promise.all([
    supabase.from("vendors").select("id, name").eq("vendor_type", "logistics").neq("status", "blocked").order("name"),
    supabase.from("shipments").select("id, shipment_number, tracking_number").neq("status", "cancelled").order("created_at", { ascending: false }).limit(200),
  ]);
  return {
    forwarders: (forwarders ?? []).map((f) => ({ value: f.id, label: f.name })),
    shipments: (shipments ?? [])
      .filter((s) => s.id !== exceptId)
      .map((s) => ({ value: s.id, label: s.tracking_number ? `${s.shipment_number} · ${s.tracking_number}` : s.shipment_number })),
  };
}
