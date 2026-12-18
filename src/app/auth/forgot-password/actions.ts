"use server";

import { z } from "zod";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

/** Always answers the same, so the page never reveals which emails have an account. */
export async function requestReset(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const email = z.email().safeParse(String(formData.get("email") ?? "").trim().toLowerCase());
  if (!email.success) return fail("Enter a valid email.");

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/confirm`,
  });
  if (error?.code === "over_email_send_rate_limit") {
    return fail("Too many emails were sent. Try again in a while, or ask an administrator to set a temporary password.");
  }
  return { ok: true, message: "If that email has an account, a reset link is on its way. Check your inbox." };
}
