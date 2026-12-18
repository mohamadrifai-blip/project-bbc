"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/current-user";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const optDate = z.preprocess((v) => (v === "" ? null : v), z.iso.date().nullable());
const optText = z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(2000).nullable());

function refresh(requirementId: string, message?: string): ActionResult {
  revalidatePath(`/requirements/${requirementId}`);
  revalidatePath("/");
  return { ok: true, message };
}

// RFQs ------------------------------------------------------------------------------
const rfqSchema = z.object({
  vendor_id: z.uuid("Choose a vendor."),
  response_due_at: optDate,
  notes: optText,
});

export async function addRfq(requirementId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const parsed = rfqSchema.safeParse({
    vendor_id: formData.get("vendor_id"),
    response_due_at: formData.get("response_due_at"),
    notes: formData.get("notes"),
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { error } = await supabase.from("rfqs").insert({ requirement_id: requirementId, ...parsed.data });
  if (error) return fail(error);
  return refresh(requirementId, "RFQ added as a draft.");
}

export async function sendRfq(requirementId: string, rfqId: string): Promise<void> {
  await requireRole(["procurement"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("send_rfq", { p_id: rfqId });
  if (error) throw new Error(error.message);
  refresh(requirementId);
}

export async function setRfqOutcome(requirementId: string, rfqId: string, status: string): Promise<void> {
  await requireRole(["procurement"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_rfq_outcome", { p_id: rfqId, p_status: status });
  if (error) throw new Error(error.message);
  refresh(requirementId);
}

export async function deleteDraftRfq(requirementId: string, rfqId: string): Promise<void> {
  await requireRole(["procurement"]);
  const supabase = await createClient();
  const { error } = await supabase.from("rfqs").delete().eq("id", rfqId).eq("status", "draft");
  if (error) throw new Error(error.message);
  refresh(requirementId);
}

// Technical review (D-05) -------------------------------------------------------------
export async function requestReview(requirementId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const department = String(formData.get("department") ?? "");
  const quotation = String(formData.get("quotation_id") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.rpc("request_technical_review", {
    p_requirement_id: requirementId,
    p_department: department,
    ...(quotation ? { p_quotation_id: quotation } : {}),
  });
  if (error) return fail(error.code === "23505" ? "A review by this department is already waiting." : error);
  return refresh(requirementId, "Review requested. The reviewers have been notified.");
}

export async function decideReview(requirementId: string, reviewId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["rnd", "developer", "project"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_technical_review", {
    p_id: reviewId,
    p_decision: String(formData.get("decision") ?? ""),
    p_technical_notes: String(formData.get("technical_notes") ?? ""),
    p_specification_gaps: String(formData.get("specification_gaps") ?? ""),
    p_required_changes: String(formData.get("required_changes") ?? ""),
  });
  if (error) return fail(error);
  return refresh(requirementId, "Decision recorded. Procurement has been notified.");
}
