"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth/current-user";
import { CAN } from "@/lib/auth/permissions";
import { storeDocument } from "@/lib/documents";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const optText = (max = 2000) => z.preprocess(blank, z.string().trim().max(max).nullable());
const optDate = z.preprocess(blank, z.iso.date("Enter a valid date.").nullable());
const optUuid = z.preprocess(blank, z.uuid().nullable());
const optNumber = (label: string) =>
  z.preprocess(blank, z.coerce.number({ error: `${label} must be a number.` }).min(0, `${label} cannot be negative.`).nullable());

const shipmentFields = {
  forwarder_vendor_id: optUuid,
  courier_or_forwarder: optText(200),
  tracking_number: optText(100),
  transport_mode: z.preprocess(blank, z.enum(["air", "sea", "courier", "land"]).nullable()),
  carrier: optText(200),
  flight_or_vessel: optText(100),
  origin: optText(200),
  destination: optText(200),
  port_of_loading: optText(100),
  port_of_discharge: optText(100),
  freight_terms: z.preprocess(blank, z.enum(["prepaid", "collect"]).nullable()),
  pieces: z.preprocess(blank, z.coerce.number().int("Pieces is a whole number.").positive("Pieces must be more than 0.").nullable()),
  gross_weight_kg: optNumber("Gross weight"),
  chargeable_weight_kg: optNumber("Chargeable weight"),
  dimensions: optText(200),
  hs_code: optText(50),
  goods_description: optText(),
  shipper_name: optText(500),
  consignee_name: optText(500),
  notify_party: optText(500),
  client_contract_number: optText(100),
  client_contract_date: optDate,
  target_ship_date: optDate,
  previous_shipment_id: optUuid,
  etd: optDate,
  eta: optDate,
  notes: optText(),
};
const shipmentSchema = z.object(shipmentFields).refine((d) => !d.etd || !d.eta || d.eta >= d.etd, { message: "The ETA cannot be before the ETD." });
const SHIPMENT_KEYS = Object.keys(shipmentFields);
const read = (f: FormData) => Object.fromEntries(SHIPMENT_KEYS.map((k) => [k, f.get(k)]));

function refresh(id: string, message?: string): ActionResult {
  revalidatePath(`/shipments/${id}`);
  revalidatePath("/shipments");
  revalidatePath("/");
  return { ok: true, message };
}

export async function createShipment(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageShipments);
  const parsed = shipmentSchema.safeParse(read(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("shipments").insert(parsed.data).select("id").single();
  if (error) return fail(error);
  revalidatePath("/shipments");
  redirect(`/shipments/${data.id}`);
}

export async function updateShipment(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageShipments);
  const parsed = shipmentSchema.safeParse(read(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  if (parsed.data.previous_shipment_id === id) return fail("A shipment cannot follow itself.");
  const supabase = await createClient();
  const { error } = await supabase.from("shipments").update(parsed.data).eq("id", id);
  if (error) return fail(error);
  return refresh(id, "Saved.");
}

const STATUS_MESSAGES = { in_transit: "Marked in transit.", delivered: "Marked delivered.", cancelled: "Cancelled.", planned: "Back to planned." } as const;

export async function setShipmentStatus(id: string, status: keyof typeof STATUS_MESSAGES): Promise<ActionResult> {
  await requireRole(CAN.manageShipments);
  const supabase = await createClient();
  const { error } = await supabase.from("shipments").update({ status, delivered_at: status === "delivered" ? new Date().toISOString() : null }).eq("id", id);
  if (error) return fail(error);
  return refresh(id, STATUS_MESSAGES[status]);
}

const itemSchema = z.object({
  purchase_order_item_id: z.uuid("Choose a PO line."),
  quantity_shipped: z.coerce.number({ error: "Enter a quantity." }).positive("The quantity must be more than 0."),
});

export async function addShipmentItem(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageShipments);
  const parsed = itemSchema.safeParse({ purchase_order_item_id: formData.get("purchase_order_item_id"), quantity_shipped: formData.get("quantity_shipped") });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the line.");
  const supabase = await createClient();
  const { error } = await supabase.from("shipment_items").insert({ shipment_id: id, ...parsed.data });
  if (error) return fail(error.code === "23505" ? "This PO line is already on the shipment; change its quantity instead." : error);
  return refresh(id, "Line added.");
}

export async function updateShipmentItem(id: string, itemId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageShipments);
  const qty = z.coerce.number().positive("The quantity must be more than 0.").safeParse(formData.get("quantity_shipped"));
  if (!qty.success) return fail(qty.error.issues[0]?.message ?? "Check the quantity.");
  const supabase = await createClient();
  const { error } = await supabase.from("shipment_items").update({ quantity_shipped: qty.data }).eq("id", itemId);
  if (error) return fail(error);
  return refresh(id, "Saved.");
}

export async function removeShipmentItem(id: string, itemId: string): Promise<ActionResult> {
  await requireRole(CAN.manageShipments);
  const supabase = await createClient();
  const { error } = await supabase.from("shipment_items").delete().eq("id", itemId);
  if (error) return fail(error);
  return refresh(id, "Removed.");
}

const money = (label: string) =>
  z.preprocess((v) => (v === "" || v === null ? 0 : v), z.coerce.number({ error: `${label} must be a number.` }).min(0, `${label} cannot be negative.`));
const forwarderInvoiceSchema = z.object({
  company_id: z.uuid("Choose the billed company."),
  currency_code: z.string().regex(/^[A-Z]{3}$/, "Choose a currency."),
  vendor_invoice_number: z.string().trim().min(1, "Enter the forwarder's invoice number.").max(100),
  invoice_date: z.iso.date("Enter the invoice date."),
  due_date: optDate,
  subtotal: money("Subtotal"),
  tax_amount: money("Tax"),
  other_charges: money("Other charges"),
  total_amount: money("Total"),
  withholding_tax_amount: money("Withholding"),
  notes: optText(),
});

/** D-40: the forwarder bills the shipment, not a PO. No PO limit and no split across POs (Q-9). */
export async function recordForwarderInvoice(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const parsed = forwarderInvoiceSchema.safeParse(Object.fromEntries(Object.keys(forwarderInvoiceSchema.shape).map((k) => [k, formData.get(k)])));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const d = parsed.data;
  const supabase = await createClient();
  const { data: invoiceId, error } = await supabase.rpc("record_forwarder_invoice", {
    p_shipment_id: id,
    p_company_id: d.company_id,
    p_currency_code: d.currency_code,
    p_vendor_invoice_number: d.vendor_invoice_number,
    p_invoice_date: d.invoice_date,
    p_due_date: d.due_date as string,
    p_subtotal: d.subtotal,
    p_tax_amount: d.tax_amount,
    p_other_charges: d.other_charges,
    p_total_amount: d.total_amount,
    p_withholding_tax_amount: d.withholding_tax_amount,
    p_notes: d.notes as string,
  });
  if (error) return fail(error.code === "23505" ? (error.message ?? "This invoice is already recorded.") : error);
  const file = formData.get("file");
  if (file instanceof File && file.size > 0) {
    const stored = await storeDocument("invoice", invoiceId, "invoice", file);
    if (!("id" in stored)) {
      revalidatePath(`/shipments/${id}`);
      return fail(`The invoice was recorded, but the file was not attached (${stored.ok ? "" : stored.error}). Attach it on the invoice page.`);
    }
  }
  revalidatePath("/invoices");
  refresh(id);
  redirect(`/invoices/${invoiceId}`);
}
