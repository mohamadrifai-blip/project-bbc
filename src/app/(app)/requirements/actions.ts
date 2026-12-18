"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth/current-user";
import { ROLES } from "@/lib/auth/permissions";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const opt = (max = 2000) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(max).nullable());
const optDate = z.preprocess((v) => (v === "" ? null : v), z.iso.date().nullable());
const optId = z.preprocess((v) => (v === "" || v === null ? null : v), z.uuid().nullable());

const headerFields = {
  title: z.string().trim().min(1, "Enter a title.").max(200),
  description: opt(),
  justification: opt(),
  priority: z.enum(["low", "normal", "high", "urgent"]),
  required_by_date: optDate,
  requesting_department_id: optId,
};
// The form's "project" select uses "internal" for requirements not tied to a project (D-38).
const createSchema = z.object({
  project: z.string().min(1, "Choose a project, or Internal."),
  ...headerFields,
});
const updateSchema = z.object({ id: z.uuid(), ...headerFields });
const read = (f: FormData) => Object.fromEntries([...f.keys()].map((k) => [k, f.get(k)]));

export async function createRequirement(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(ROLES);
  const parsed = createSchema.safeParse(read(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const { project, ...values } = parsed.data;
  const isInternal = project === "internal";
  if (!isInternal && !z.uuid().safeParse(project).success) return fail("Choose a project, or Internal.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("requirements")
    .insert({ ...values, is_internal: isInternal, project_id: isInternal ? null : project })
    .select("id")
    .single();
  if (error) return fail(error);
  redirect(`/requirements/${data.id}`);
}

export async function updateRequirement(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(ROLES);
  const parsed = updateSchema.safeParse(read(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const { id, ...values } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.from("requirements").update(values).eq("id", id).select("id");
  if (error) return fail(error);
  if (!data.length) return fail("This requirement can no longer be edited.");
  revalidatePath(`/requirements/${id}`);
  return { ok: true };
}

export async function deleteDraft(id: string): Promise<void> {
  await requireRole(ROLES);
  const supabase = await createClient();
  const { error } = await supabase.from("requirements").delete().eq("id", id).eq("status", "draft");
  if (error) throw new Error(error.message);
  redirect("/requirements");
}

const itemSchema = z.object({
  product_id: optId,
  category_id: z.uuid("Choose a category."),
  description: z.string().trim().min(1, "Describe the item.").max(500),
  specifications: opt(),
  quantity: z.coerce.number({ error: "Enter a quantity." }).positive("Quantity must be more than 0."),
  unit_id: z.uuid("Choose a unit."),
  preferred_brand: opt(200),
  preferred_model: opt(200),
  required_by_date: optDate,
});

export async function addItem(requirementId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(ROLES);
  const parsed = itemSchema.safeParse(read(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { data: last } = await supabase
    .from("requirement_items")
    .select("line_no")
    .eq("requirement_id", requirementId)
    .order("line_no", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase
    .from("requirement_items")
    .insert({ requirement_id: requirementId, line_no: (last?.line_no ?? 0) + 1, ...parsed.data });
  if (error) return fail(error.code === "42501" ? "Items can only be changed while the requirement is a draft or awaiting acceptance." : error);
  revalidatePath(`/requirements/${requirementId}`);
  return { ok: true, message: "Item added." };
}

export async function removeItem(requirementId: string, itemId: string): Promise<void> {
  await requireRole(ROLES);
  const supabase = await createClient();
  const { error } = await supabase.from("requirement_items").delete().eq("id", itemId);
  if (error) throw new Error(error.message);
  revalidatePath(`/requirements/${requirementId}`);
}

function done(id: string, message: string): ActionResult {
  revalidatePath(`/requirements/${id}`);
  revalidatePath("/requirements");
  revalidatePath("/");
  return { ok: true, message };
}

export async function submitRequirement(id: string): Promise<ActionResult> {
  await requireRole(ROLES);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_requirement", { p_id: id });
  if (error) return fail(error);
  return done(id, `Submitted as ${data}. Procurement has been notified.`);
}

export async function acceptRequirement(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const noReview = formData.get("no_review") === "on";
  const reviewers = noReview ? [] : formData.getAll("reviewers").map(String);
  const reason = noReview ? String(formData.get("no_review_reason") ?? "").trim() : "";
  if (!noReview && reviewers.length === 0) return fail("Choose who reviews the quotations, or tick No technical review needed.");
  if (noReview && !reason) return fail("Give the reason no technical review is needed.");
  const owner = String(formData.get("procurement_owner_id") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_requirement", {
    p_id: id,
    p_reviewers: reviewers,
    ...(reason ? { p_no_review_reason: reason } : {}),
    ...(owner ? { p_owner_id: owner } : {}),
  });
  if (error) return fail(error);
  return done(id, "Accepted. The requester has been notified.");
}

export async function rejectRequirement(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("reject_requirement", { p_id: id, p_comment: String(formData.get("comment") ?? "") });
  if (error) return fail(error);
  return done(id, "Rejected. The requester has been notified.");
}

export async function cancelRequirement(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(ROLES);
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_requirement", { p_id: id, p_comment: String(formData.get("comment") ?? "") });
  if (error) return fail(error);
  return done(id, "Cancelled.");
}

export async function completeRequirement(id: string): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("complete_requirement", { p_id: id });
  if (error) return fail(error);
  return done(id, "Marked as completed.");
}
