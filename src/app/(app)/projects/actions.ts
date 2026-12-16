"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth/current-user";
import { CAN, ROLES } from "@/lib/auth/permissions";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const opt = (max = 500) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(max).nullable());
const optDate = z.preprocess((v) => (v === "" ? null : v), z.iso.date().nullable());
const optId = z.preprocess((v) => (v === "" ? null : v), z.uuid().nullable());

const fields = {
  name: z.string().trim().min(1, "Enter the project name.").max(200),
  client_name: opt(200),
  description: opt(2000),
  status: z.enum(["planned", "active", "on_hold", "completed", "cancelled"]),
  start_date: optDate,
  target_end_date: optDate,
  project_manager_id: optId,
  client_contract_number: opt(100),
  client_contract_date: optDate,
};
const createSchema = z.object({
  project_code: z.string().trim().regex(/^[A-Za-z0-9._-]{2,30}$/, "Code: 2–30 letters, digits, dots, dashes or underscores."),
  ...fields,
});
const updateSchema = z.object({ id: z.uuid(), ...fields });
const read = (f: FormData) => Object.fromEntries([...f.keys()].map((k) => [k, f.get(k)]));

export async function createProject(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.createProjects);
  const parsed = createSchema.safeParse(read(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("projects").insert(parsed.data).select("id").single();
  if (error) return fail(error);
  redirect(`/projects/${data.id}`);
}

export async function updateProject(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(ROLES);
  const parsed = updateSchema.safeParse(read(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const { id, ...values } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.from("projects").update(values).eq("id", id).select("id");
  if (error) return fail(error);
  if (!data.length) return fail("Only Procurement, the project manager and team members can edit this project.");
  revalidatePath(`/projects/${id}`);
  return { ok: true };
}

export async function addMember(projectId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(ROLES);
  const userId = z.uuid().safeParse(formData.get("user_id"));
  if (!userId.success) return fail("Choose a person.");
  const role = String(formData.get("project_role") ?? "").trim() || null;
  const supabase = await createClient();
  const { error } = await supabase.from("project_members").insert({ project_id: projectId, user_id: userId.data, project_role: role });
  if (error) return fail(error.code === "23505" ? "This person is already in the team." : error);
  revalidatePath(`/projects/${projectId}`);
  return { ok: true, message: "Added to the team." };
}

export async function removeMember(projectId: string, userId: string): Promise<void> {
  await requireRole(ROLES);
  const supabase = await createClient();
  const { error } = await supabase.from("project_members").delete().eq("project_id", projectId).eq("user_id", userId);
  if (error) throw new Error(error.message);
  revalidatePath(`/projects/${projectId}`);
}
