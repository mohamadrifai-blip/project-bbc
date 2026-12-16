"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth/current-user";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

const fields = {
  legal_name: z.string().trim().min(1, "Enter the legal name.").max(200),
  country_code: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "Use a 2-letter country code, e.g. ID or SG."),
  tax_id: z.preprocess(blankToNull, z.string().trim().max(50).nullable()),
  address: z.preprocess(blankToNull, z.string().trim().max(500).nullable()),
};
const createSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{2,12}$/, "Code: 2–12 letters, digits or dashes."),
  ...fields,
});
const updateSchema = z.object({ id: z.uuid(), is_active: z.boolean(), ...fields });

const read = (f: FormData) => ({
  id: f.get("id"),
  code: f.get("code"),
  legal_name: f.get("legal_name"),
  country_code: f.get("country_code"),
  tax_id: f.get("tax_id"),
  address: f.get("address"),
  is_active: f.get("is_active") === "on",
});

export async function createCompany(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["admin"]);
  const parsed = createSchema.safeParse(read(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { error } = await supabase.from("companies").insert(parsed.data);
  if (error) return fail(error);
  revalidatePath("/settings/companies");
  return { ok: true, message: `${parsed.data.code} added.` };
}

export async function updateCompany(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["admin"]);
  const parsed = updateSchema.safeParse(read(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const { id, ...values } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("companies").update(values).eq("id", id);
  if (error) return fail(error);
  revalidatePath("/settings/companies");
  redirect("/settings/companies");
}
