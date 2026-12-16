"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/current-user";
import { storeDocument } from "@/lib/documents";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const optText = (max = 500) => z.preprocess(blank, z.string().trim().max(max).nullable());
const optDate = z.preprocess(blank, z.iso.date("Enter a valid date.").nullable());

function refresh(invoiceId: string, message?: string): ActionResult {
  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath("/invoices");
  revalidatePath("/payments");
  revalidatePath("/purchase-orders", "layout");
  revalidatePath("/");
  return { ok: true, message };
}

export async function cancelInvoice(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_invoice", { p_id: id, p_reason: String(formData.get("reason") ?? "") });
  if (error) return fail(error);
  return refresh(id, "Invoice cancelled.");
}

const paymentSchema = z
  .object({
    payment_date: z.iso.date("Enter the payment date."),
    amount: z.coerce.number({ error: "Enter the amount." }).positive("The amount must be more than 0."),
    payment_method: z.enum(["bank_transfer", "cash", "card", "other"], { error: "Choose the method." }),
    payer_company_id: z.preprocess(blank, z.uuid().nullable()),
    payment_reference: optText(100),
    remittance_info: optText(),
    charge_bearer: z.preprocess(blank, z.enum(["OUR", "SHA", "BEN"]).nullable()),
    exchange_rate_to_base: z.preprocess(blank, z.coerce.number().positive("The rate must be more than 0.").nullable()),
    exchange_rate_date: optDate,
    notes: optText(2000),
  })
  .refine((d) => (d.exchange_rate_to_base === null) === (d.exchange_rate_date === null), {
    message: "Give the exchange rate and its date together, or neither (D-14).",
  });

/** Record the payment (the database checks it against the outstanding amount), then attach the proof if given. */
export async function recordPayment(invoiceId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const keys = ["payment_date", "amount", "payment_method", "payer_company_id", "payment_reference", "remittance_info", "charge_bearer",
    "exchange_rate_to_base", "exchange_rate_date", "notes"];
  const parsed = paymentSchema.safeParse(Object.fromEntries(keys.map((k) => [k, formData.get(k)])));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const d = parsed.data;
  const supabase = await createClient();
  const { data: paymentId, error } = await supabase.rpc("record_payment", {
    p_invoice_id: invoiceId,
    p_payment_date: d.payment_date,
    p_amount: d.amount,
    p_payment_method: d.payment_method,
    p_payer_company_id: d.payer_company_id as string,
    p_payment_reference: d.payment_reference as string,
    p_remittance_info: d.remittance_info as string,
    p_charge_bearer: d.charge_bearer as string,
    p_exchange_rate_to_base: d.exchange_rate_to_base as number,
    p_exchange_rate_date: d.exchange_rate_date as string,
    p_notes: d.notes as string,
  });
  if (error) return fail(error);
  const file = formData.get("file");
  if (file instanceof File && file.size > 0) {
    const stored = await storeDocument("payment", paymentId, "payment_proof", file);
    if (!("id" in stored)) {
      refresh(invoiceId);
      return fail(`The payment was recorded, but the proof was not attached (${stored.ok ? "" : stored.error}). Attach it from the payment row.`);
    }
  }
  return refresh(invoiceId, "Payment recorded.");
}

export async function attachPaymentProof(invoiceId: string, paymentId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const stored = await storeDocument("payment", paymentId, "payment_proof", formData.get("file"));
  if (!("id" in stored)) return stored;
  return refresh(invoiceId, "Proof attached.");
}

export async function voidPayment(invoiceId: string, paymentId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("void_payment", { p_id: paymentId, p_reason: String(formData.get("reason") ?? "") });
  if (error) return fail(error);
  return refresh(invoiceId, "Payment voided.");
}
