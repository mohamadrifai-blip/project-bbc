"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth/current-user";
import { CAN } from "@/lib/auth/permissions";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

const arrivalSchema = z.object({
  received_at: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Enter when the goods arrived.").transform((v) => `${v}:00+07:00`),
  received_by: z.preprocess(blank, z.uuid().nullable()),
  shipment_id: z.preprocess(blank, z.uuid().nullable()),
  notes: z.preprocess(blank, z.string().trim().max(2000).nullable()),
});

function refreshAll(poId: string, shipmentId?: string | null) {
  revalidatePath("/receiving");
  revalidatePath(`/purchase-orders/${poId}`);
  if (shipmentId) revalidatePath(`/shipments/${shipmentId}`);
  revalidatePath("/inventory");
  revalidatePath("/");
}

/** Step 1 (D-18): what arrived, per line. Lines left blank or 0 are not on this receipt. */
export async function recordArrival(poId: string, type: "warehouse" | "service_acceptance", _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(type === "warehouse" ? CAN.receiveGoods : CAN.acceptServices);
  const parsed = arrivalSchema.safeParse(Object.fromEntries(["received_at", "received_by", "shipment_id", "notes"].map((k) => [k, formData.get(k)])));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const lines = [];
  for (const [key, raw] of formData.entries()) {
    if (!key.startsWith("qty.") || String(raw).trim() === "") continue;
    const quantity = Number(raw);
    if (!Number.isFinite(quantity) || quantity < 0) return fail("Received quantities must be numbers, 0 or more.");
    if (quantity > 0) lines.push({ purchase_order_item_id: key.slice(4), quantity_received: quantity });
  }
  if (!lines.length) return fail("Enter the quantity received on at least one line.");
  const d = parsed.data;
  const supabase = await createClient();
  const { data: receiptId, error } = await supabase.rpc("record_goods_arrival", {
    p_purchase_order_id: poId,
    p_shipment_id: d.shipment_id as string,
    p_receipt_type: type,
    p_received_at: d.received_at,
    p_received_by: d.received_by as string,
    p_notes: d.notes as string,
    p_lines: lines,
  });
  if (error) return fail(error);
  refreshAll(poId, d.shipment_id);
  redirect(`/receiving/${receiptId}`);
}

/** Step 2 (D-18, D-19): accepted and rejected per line, with location and serials. Stock and assets post together. */
export async function completeInspection(receiptId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.receiveGoods);
  const ids = formData.getAll("line").map(String);
  const lines = [];
  for (const id of ids) {
    const get = (k: string) => String(formData.get(`${id}.${k}`) ?? "").trim();
    const accepted = Number(get("accepted"));
    const rejected = Number(get("rejected") || 0);
    if (get("accepted") === "" || !Number.isFinite(accepted) || !Number.isFinite(rejected)) return fail("Enter the accepted quantity on every line.");
    const serials = get("serials").split(/[\n,;\t]+/).map((s) => s.trim()).filter(Boolean);
    lines.push({
      goods_receipt_item_id: id,
      quantity_accepted: accepted,
      quantity_rejected: rejected,
      location_id: get("location_id") || null,
      condition: get("condition") || "good",
      notes: get("notes") || null,
      serials,
    });
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("complete_inspection", { p_receipt_id: receiptId, p_lines: lines });
  if (error) return fail(error.code === "23505" ? (error.message ?? "A serial number is already registered.") : error);
  const { data: g } = await supabase.from("goods_receipts").select("purchase_order_id, shipment_id").eq("id", receiptId).single();
  if (g) refreshAll(g.purchase_order_id, g.shipment_id);
  revalidatePath(`/receiving/${receiptId}`);
  revalidatePath("/assets");
  return { ok: true, message: "Inspection complete. Stock is posted." };
}

export async function voidReceipt(receiptId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole([...CAN.receiveGoods, ...CAN.acceptServices]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("void_goods_receipt", { p_id: receiptId, p_reason: String(formData.get("reason") ?? "") });
  if (error) return fail(error);
  const { data: g } = await supabase.from("goods_receipts").select("purchase_order_id, shipment_id").eq("id", receiptId).single();
  if (g) refreshAll(g.purchase_order_id, g.shipment_id);
  revalidatePath(`/receiving/${receiptId}`);
  revalidatePath("/assets");
  return { ok: true, message: "Voided." };
}
