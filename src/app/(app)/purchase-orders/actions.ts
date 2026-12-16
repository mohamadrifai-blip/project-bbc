"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth/current-user";
import { storeDocument } from "@/lib/documents";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const optText = (max = 2000) => z.preprocess(blank, z.string().trim().max(max).nullable());
const optDate = z.preprocess(blank, z.iso.date("Enter a valid date.").nullable());
const money = (label: string) =>
  z.preprocess((v) => (v === "" || v === null ? 0 : v), z.coerce.number({ error: `${label} must be a number.` }).min(0, `${label} cannot be negative.`));

function refresh(id: string, message?: string): ActionResult {
  revalidatePath(`/purchase-orders/${id}`);
  revalidatePath("/purchase-orders");
  revalidatePath("/invoices");
  revalidatePath("/");
  return { ok: true, message };
}

const detailsSchema = z
  .object({
    expected_delivery_date: optDate,
    vendor_reference: optText(100),
    ship_via: optText(200),
    ship_to: optText(1000),
    notes: optText(),
    exchange_rate_to_base: z.preprocess(blank, z.coerce.number().positive("The rate must be more than 0.").nullable()),
    exchange_rate_date: optDate,
  })
  .refine((d) => (d.exchange_rate_to_base === null) === (d.exchange_rate_date === null), {
    message: "Give the exchange rate and its date together, or neither (D-14).",
  });

export async function updatePurchaseOrder(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const parsed = detailsSchema.safeParse(
    Object.fromEntries(["expected_delivery_date", "vendor_reference", "ship_via", "ship_to", "notes", "exchange_rate_to_base", "exchange_rate_date"].map((k) => [k, formData.get(k)])),
  );
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("purchase_orders").update(parsed.data).eq("id", id).select("id");
  if (error) return fail(error);
  if (!data.length) return fail("Only an issued purchase order can be edited.");
  return refresh(id, "Saved.");
}

export async function closePurchaseOrder(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("close_purchase_order", { p_id: id, p_reason: String(formData.get("reason") ?? "") });
  if (error) return fail(error);
  return refresh(id, "Closed.");
}

export async function cancelPurchaseOrder(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_purchase_order", { p_id: id, p_reason: String(formData.get("reason") ?? "") });
  if (error) return fail(error);
  return refresh(id, "Cancelled.");
}

const invoiceSchema = z.object({
  vendor_invoice_number: z.string().trim().min(1, "Enter the vendor's invoice number.").max(100),
  invoice_type: z.enum(["standard", "down_payment"]),
  invoice_date: z.iso.date("Enter the invoice date."),
  due_date: optDate,
  subtotal: money("Subtotal"),
  tax_amount: money("Tax"),
  other_charges: money("Other charges"),
  total_amount: money("Total"),
  withholding_tax_amount: money("Withholding"),
  down_payment_deducted: money("Down payment deducted"),
  notes: optText(),
});

/** Record the invoice (the database checks duplicates and the PO limit), then attach the PDF if given. */
export async function recordInvoice(poId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const parsed = invoiceSchema.safeParse(Object.fromEntries(Object.keys(invoiceSchema.shape).map((k) => [k, formData.get(k)])));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const d = parsed.data;
  const supabase = await createClient();
  const { data: invoiceId, error } = await supabase.rpc("record_invoice", {
    p_purchase_order_id: poId,
    p_vendor_invoice_number: d.vendor_invoice_number,
    p_invoice_type: d.invoice_type,
    p_invoice_date: d.invoice_date,
    p_due_date: d.due_date as string,
    p_subtotal: d.subtotal,
    p_tax_amount: d.tax_amount,
    p_other_charges: d.other_charges,
    p_total_amount: d.total_amount,
    p_withholding_tax_amount: d.withholding_tax_amount,
    p_down_payment_deducted: d.down_payment_deducted,
    p_notes: d.notes as string,
  });
  // The duplicate-number message names the invoice (BR-29); keep it rather than the generic one.
  if (error) return fail(error.code === "23505" ? (error.message ?? "This invoice is already recorded.") : error);
  const file = formData.get("file");
  if (file instanceof File && file.size > 0) {
    const stored = await storeDocument("invoice", invoiceId, "invoice", file);
    if (!("id" in stored)) {
      revalidatePath(`/purchase-orders/${poId}`);
      return fail(`The invoice was recorded, but the file was not attached (${stored.ok ? "" : stored.error}). Attach it on the invoice page.`);
    }
  }
  refresh(poId);
  redirect(`/invoices/${invoiceId}`);
}
