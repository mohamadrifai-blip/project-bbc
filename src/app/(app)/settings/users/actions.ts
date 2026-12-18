"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { requireRole } from "@/lib/auth/current-user";
import { ROLES } from "@/lib/auth/permissions";
import { fail, type ActionResult } from "@/lib/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const optionalId = z.preprocess((v) => (v === "" || v === "none" ? null : v), z.uuid().nullable());

const userFields = {
  full_name: z.string().trim().min(1, "Enter the full name.").max(120),
  department_id: optionalId,
  roles: z.array(z.enum(ROLES)),
};

const inviteSchema = z.object({ email: z.email("Enter a valid email."), ...userFields });
const updateSchema = z.object({ id: z.uuid(), is_active: z.boolean(), ...userFields });

function readUserForm(formData: FormData) {
  return {
    id: formData.get("id"),
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    full_name: formData.get("full_name"),
    department_id: formData.get("department_id"),
    roles: formData.getAll("roles"),
    is_active: formData.get("is_active") === "on",
  };
}

/** Invite-only access (D-34): the service role is used for the Auth invite and nothing else. */
export async function inviteUser(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["admin"]);
  const parsed = inviteSchema.safeParse(readUserForm(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const { email, full_name, department_id, roles } = parsed.data;

  const { data, error } = await createAdminClient().auth.admin.inviteUserByEmail(email, {
    data: { full_name },
    redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/confirm`,
  });
  if (error || !data.user) {
    return fail(error?.code === "email_exists" ? "A user with this email already exists." : "The invitation could not be sent.");
  }

  // Department and roles are written as the admin, so RLS and the audit log apply.
  const supabase = await createClient();
  const userId = data.user.id;
  if (department_id) {
    const { error: e } = await supabase.from("profiles").update({ department_id }).eq("id", userId);
    if (e) return fail(e);
  }
  if (roles.length) {
    const { error: e } = await supabase.from("user_roles").insert(roles.map((role_code) => ({ user_id: userId, role_code })));
    if (e) return fail(e);
  }
  revalidatePath("/settings/users");
  return { ok: true, message: `Invitation sent to ${email}.` };
}

export async function updateUser(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["admin"]);
  const parsed = updateSchema.safeParse(readUserForm(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const { id, full_name, department_id, roles, is_active } = parsed.data;
  const supabase = await createClient();

  const { data: current, error: readError } = await supabase
    .from("profiles")
    .select("is_active, user_roles(role_code)")
    .eq("id", id)
    .single();
  if (readError) return fail(readError);

  const before = new Set(current.user_roles.map((r) => r.role_code));
  const toAdd = roles.filter((r) => !before.has(r));
  const toRemove = [...before].filter((r) => !roles.includes(r as (typeof ROLES)[number]));

  const admin = createAdminClient();
  // Reactivate: lift the Auth ban first. Deactivate: block data access first (DB), then ban.
  if (is_active && !current.is_active) {
    const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: "none" });
    if (error) return fail("The account could not be reactivated.");
  }

  const { error: profileError } = await supabase.from("profiles").update({ full_name, department_id, is_active }).eq("id", id);
  if (profileError) return fail(profileError);

  if (toRemove.length) {
    const { error } = await supabase.from("user_roles").delete().eq("user_id", id).in("role_code", toRemove);
    if (error) return fail(error);
  }
  if (toAdd.length) {
    const { error } = await supabase.from("user_roles").insert(toAdd.map((role_code) => ({ user_id: id, role_code })));
    if (error) return fail(error);
  }

  if (!is_active && current.is_active) {
    const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: "876000h" });
    if (error) return fail("Data access is blocked, but the sign-in could not be disabled. Try saving again.");
  }

  revalidatePath("/settings/users");
  return { ok: true };
}

/** Sends the invitation again to someone who has not accepted it yet (Supabase allows this until they do). */
export async function resendInvitation(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["admin"]);
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return fail("Choose a user.");
  const supabase = await createClient();
  const [{ data: state }, { data: profile }] = await Promise.all([
    supabase.rpc("user_access_state"),
    supabase.from("profiles").select("email, full_name").eq("id", id.data).maybeSingle(),
  ]);
  if (!profile) return fail("This user no longer exists.");
  if (!state?.find((s) => s.user_id === id.data)?.invite_pending) return fail("This user has already accepted the invitation.");

  const { error } = await createAdminClient().auth.admin.inviteUserByEmail(profile.email, {
    data: { full_name: profile.full_name },
    redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/confirm`,
  });
  if (error?.code === "over_email_send_rate_limit") {
    return fail("The email limit was reached. Try again later, or set up your own email provider in Supabase.");
  }
  if (error) return fail("The invitation could not be sent.");
  return { ok: true, message: `Invitation sent again to ${profile.email}.` };
}

/** Deletes a user who never signed in; the database refuses anyone who has, or who is on a record. */
export async function removeUnusedUser(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["admin"]);
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return fail("Choose a user.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_unused_user", { p_user_id: id.data });
  if (error) return fail(error);
  revalidatePath("/settings/users");
  redirect("/settings/users");
}

/**
 * For when email is not an option: sets a random one-time password, which the user must replace at
 * their next sign in. Shown to the admin once; it is not stored anywhere.
 */
export async function setTemporaryPassword(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const me = await requireRole(["admin"]);
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return fail("Choose a user.");
  if (id.data === me.id) return fail("Change your own password from your profile.");
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("email").eq("id", id.data).maybeSingle();
  if (!profile) return fail("This user no longer exists.");

  const password = randomBytes(12).toString("base64url");
  const { error } = await createAdminClient().auth.admin.updateUserById(id.data, {
    password,
    app_metadata: { must_change_password: true },
  });
  if (error) return fail("The temporary password could not be set.");
  return {
    ok: true,
    message: `Temporary password for ${profile.email}: ${password}  Share it privately. They must choose their own password when they sign in.`,
  };
}
