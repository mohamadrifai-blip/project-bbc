"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth/current-user";
import { ROLES } from "@/lib/auth/permissions";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const optText = (max = 4000) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(max).nullable());
const optId = z.preprocess((v) => (v === "" || v === null ? null : v), z.uuid().nullable());
const optDate = z.preprocess((v) => (v === "" || v === null ? null : v), z.iso.date().nullable());

const activitySchema = z.object({
  activity_type: z.enum(["meeting", "call", "email", "site_visit", "vendor_visit", "note", "other"]),
  title: z.string().trim().min(1, "Enter a title.").max(200),
  // datetime-local gives "YYYY-MM-DDTHH:mm" in the user's clock; the business time zone is Asia/Jakarta (D-44).
  occurred_at: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Enter when it happened.").transform((v) => `${v}:00+07:00`),
  visibility: z.enum(["internal", "commercial"]),
  project_id: optId,
  vendor_id: optId,
  requirement_id: optId,
  purchase_order_id: optId,
  agenda: optText(),
  notes: optText(),
  decisions: optText(),
});
const read = (f: FormData, keys: string[]) => Object.fromEntries(keys.map((k) => [k, f.get(k) ?? null]));
const ACTIVITY_KEYS = Object.keys(activitySchema.shape);

export async function createActivity(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(ROLES);
  const parsed = activitySchema.safeParse(read(formData, ACTIVITY_KEYS));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("activities").insert(parsed.data).select("id").single();
  if (error) return fail(error);
  redirect(`/activities/${data.id}`);
}

export async function updateActivity(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(ROLES);
  const parsed = activitySchema.safeParse(read(formData, ACTIVITY_KEYS));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("activities").update(parsed.data).eq("id", id).select("id");
  if (error) return fail(error);
  if (!data.length) return fail("Only the person who logged this activity can edit it.");
  revalidatePath(`/activities/${id}`);
  return { ok: true };
}

/** One field picks the participant: "user:<id>", "contact:<id>", or a typed external name. */
export async function addParticipant(activityId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(ROLES);
  const who = String(formData.get("who") ?? "");
  const externalName = String(formData.get("external_name") ?? "").trim();
  const org = String(formData.get("external_organization") ?? "").trim() || null;
  const row: { activity_id: string; user_id?: string; vendor_contact_id?: string; external_name?: string; external_organization?: string | null } = {
    activity_id: activityId,
  };
  if (who.startsWith("user:")) row.user_id = who.slice(5);
  else if (who.startsWith("contact:")) row.vendor_contact_id = who.slice(8);
  else if (externalName) Object.assign(row, { external_name: externalName, external_organization: org });
  else return fail("Choose a person, or type an outside participant's name.");
  const supabase = await createClient();
  const { error } = await supabase.from("activity_participants").insert(row);
  if (error) return fail(error);
  revalidatePath(`/activities/${activityId}`);
  return { ok: true, message: "Participant added." };
}

export async function removeParticipant(activityId: string, participantId: string): Promise<void> {
  await requireRole(ROLES);
  const supabase = await createClient();
  const { error } = await supabase.from("activity_participants").delete().eq("id", participantId);
  if (error) throw new Error(error.message);
  revalidatePath(`/activities/${activityId}`);
}

// Action items --------------------------------------------------------------------------
const actionSchema = z.object({
  title: z.string().trim().min(1, "Enter what needs doing.").max(200),
  description: optText(),
  assigned_to: z.uuid("Choose who does it."),
  due_date: optDate,
  priority: z.enum(["low", "normal", "high", "urgent"]),
});
const ACTION_KEYS = Object.keys(actionSchema.shape);

export async function createActionItem(
  links: { activity_id?: string; project_id?: string; vendor_id?: string; requirement_id?: string; purchase_order_id?: string },
  backTo: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  await requireRole(ROLES);
  const parsed = actionSchema.safeParse(read(formData, ACTION_KEYS));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { error } = await supabase.from("action_items").insert({ ...links, ...parsed.data });
  if (error) return fail(error);
  revalidatePath(backTo);
  revalidatePath("/action-items");
  return { ok: true, message: "Action item added. The assignee has been notified." };
}

export async function updateActionItem(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(ROLES);
  const parsed = actionSchema.safeParse(read(formData, ACTION_KEYS));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("action_items").update(parsed.data).eq("id", id).select("id");
  if (error) return fail(error);
  if (!data.length) return fail("Only the assignee or the creator can edit this action item.");
  revalidatePath(`/action-items/${id}`);
  return { ok: true };
}

export async function setActionStatus(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(ROLES);
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_action_item_status", {
    p_id: id,
    p_status: String(formData.get("status") ?? ""),
    p_notes: String(formData.get("completion_notes") ?? ""),
  });
  if (error) return fail(error);
  revalidatePath(`/action-items/${id}`);
  revalidatePath("/action-items");
  revalidatePath("/");
  return { ok: true, message: "Status updated." };
}
