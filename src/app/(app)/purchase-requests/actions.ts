"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth/current-user";
import { storeDocument } from "@/lib/documents";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const optText = (max = 2000) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(max).nullable());
const money = z.preprocess((v) => (v === "" || v === null ? 0 : v), z.coerce.number().min(0, "Amounts cannot be negative."));

function refresh(id: string, message?: string): ActionResult {
  revalidatePath(`/purchase-requests/${id}`);
  revalidatePath("/purchase-requests");
  revalidatePath("/");
  return { ok: true, message };
}

/** A draft PR from one quotation: the ticked lines at the typed quantities. */
export async function createPurchaseRequest(quotationId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const company = z.uuid().safeParse(formData.get("company_id"));
  if (!company.success) return fail("Choose the buying company.");
  const lines = [];
  for (const id of formData.getAll("include").map(String)) {
    const quantity = Number(formData.get(`${id}.quantity`));
    if (!(quantity > 0)) return fail("Quantities must be more than 0.");
    lines.push({ quotation_item_id: id, quantity });
  }
  if (lines.length === 0) return fail("Tick at least one line.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_purchase_request", {
    p_quotation_id: quotationId,
    p_company_id: company.data,
    p_lines: lines,
  });
  if (error) return fail(error);
  redirect(`/purchase-requests/${data}`);
}

const headerSchema = z.object({
  company_id: z.uuid("Choose the buying company."),
  justification: optText(),
  selection_rationale: optText(),
  discount_amount: money,
  tax_amount: money,
  shipping_amount: money,
  other_costs: money,
  payment_terms: optText(500),
  incoterm: z.preprocess((v) => (v === "" ? null : v), z.enum(["EXW", "FCA", "FOB", "CFR", "CIF", "CPT", "CIP", "DAP", "DPU", "DDP"]).nullable()),
  incoterm_place: optText(100),
  expired_quote_acknowledged: z.boolean(),
});

export async function updatePurchaseRequest(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const keys = Object.keys(headerSchema.shape).filter((k) => k !== "expired_quote_acknowledged");
  const parsed = headerSchema.safeParse({
    ...Object.fromEntries(keys.map((k) => [k, formData.get(k)])),
    expired_quote_acknowledged: formData.get("expired_quote_acknowledged") === "on",
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("purchase_requests").update(parsed.data).eq("id", id).select("id");
  if (error) return fail(error);
  if (!data.length) return fail("Only a draft can be edited, and the company must be active.");
  return refresh(id, "Saved.");
}

export async function setLine(id: string, quotationItemId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const quantity = Number(formData.get("quantity") ?? 0);
  if (!(quantity >= 0)) return fail("Enter a quantity, or 0 to remove the line.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_purchase_request_line", { p_pr_id: id, p_quotation_item_id: quotationItemId, p_quantity: quantity });
  if (error) return fail(error);
  return refresh(id, quantity === 0 ? "Line removed." : "Saved.");
}

export async function submitPurchaseRequest(id: string): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_purchase_request", { p_id: id });
  if (error) return fail(error);
  return refresh(id, `Submitted as ${data}.`);
}

export async function recallPurchaseRequest(id: string): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("recall_purchase_request", { p_id: id });
  if (error) return fail(error);
  return refresh(id, "Recalled to draft.");
}

const decisionSchema = z.object({
  approver_id: z.uuid("Choose who signed."),
  decided_on: z.iso.date("Enter the signing date."),
});

/** Q-13: upload the scanned signed PO, then record the approval and create the PO in one database call. */
export async function recordSignedPo(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const parsed = decisionSchema
    .extend({ po_number: z.string().trim().min(1, "Enter the PO number.").max(60), po_date: z.iso.date("Enter the PO date.") })
    .safeParse(Object.fromEntries(["approver_id", "decided_on", "po_number", "po_date"].map((k) => [k, formData.get(k)])));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const stored = await storeDocument("purchase_request", id, "po_signed", formData.get("file"));
  if (!("id" in stored)) return stored;
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_signed_po", {
    p_pr_id: id,
    p_approver_id: parsed.data.approver_id,
    p_decided_on: parsed.data.decided_on,
    p_po_number: parsed.data.po_number,
    p_po_date: parsed.data.po_date,
    p_document_id: stored.id,
  });
  if (error) {
    // The scan stays attached to the PR, so it can be reused or withdrawn.
    return fail(error.code === "23505" ? `PO number ${parsed.data.po_number} is already used.` : error);
  }
  return refresh(id, `PO ${parsed.data.po_number} recorded.`);
}

export async function recordRejection(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const parsed = decisionSchema.safeParse({ approver_id: formData.get("approver_id"), decided_on: formData.get("decided_on") });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_rejection", {
    p_pr_id: id,
    p_approver_id: parsed.data.approver_id,
    p_decided_on: parsed.data.decided_on,
    p_comment: String(formData.get("comment") ?? ""),
  });
  if (error) return fail(error);
  return refresh(id, "Rejection recorded.");
}

export async function revisePurchaseRequest(id: string): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("revise_purchase_request", { p_id: id });
  if (error) return fail(error);
  return refresh(id, "Revised: this is now a draft of the next revision.");
}

export async function cancelPurchaseRequest(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_purchase_request", { p_id: id, p_reason: String(formData.get("reason") ?? "") });
  if (error) return fail(error);
  return refresh(id, "Cancelled.");
}
