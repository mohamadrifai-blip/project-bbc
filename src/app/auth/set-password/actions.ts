"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { fail, type ActionResult } from "@/lib/errors";

const schema = z
  .object({ password: z.string().min(10, "Use at least 10 characters."), confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: "The passwords do not match." });

export async function setPassword(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = schema.safeParse({ password: formData.get("password"), confirm: formData.get("confirm") });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the password.");

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return fail(error.message);

  // Lift the "must change password" requirement an admin's temporary password set.
  const { data } = await supabase.auth.getUser();
  if (data.user?.app_metadata?.must_change_password) {
    await createAdminClient().auth.admin.updateUserById(data.user.id, { app_metadata: { must_change_password: false } });
  }
  redirect("/");
}
