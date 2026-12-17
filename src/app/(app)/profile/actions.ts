"use server";

import { createClient as createAnonClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/current-user";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const nameSchema = z.string().trim().min(1, "Enter your name.").max(120, "Use up to 120 characters.");

export async function updateName(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireUser();
  const parsed = nameSchema.safeParse(formData.get("full_name"));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check your name.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_my_name", { p_full_name: parsed.data });
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved." };
}

const passwordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password."),
    password: z.string().min(10, "Use at least 10 characters."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "The new passwords do not match." });

export async function changePassword(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = passwordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the passwords.");

  // Check the current password on a throwaway client, so this request's session cookies are untouched.
  const check = createAnonClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: wrong } = await check.auth.signInWithPassword({ email: user.email, password: parsed.data.current });
  if (wrong) return fail(wrong.code === "invalid_credentials" ? "Your current password is incorrect." : "Your current password could not be checked. Try again.");
  await check.auth.signOut({ scope: "local" });

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return fail(error.message);
  const { error: othersError } = await supabase.auth.signOut({ scope: "others" });
  return { ok: true, message: othersError ? "Password changed. Other devices could not be signed out." : "Password changed. Other devices are signed out." };
}
