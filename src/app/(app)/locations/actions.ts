"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/current-user";
import { CAN } from "@/lib/auth/permissions";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{2,20}$/, "Code: 2–20 letters, digits or dashes."),
  name: z.string().trim().min(1, "Enter a name.").max(100),
  description: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(500).nullable()),
});

export async function createLocation(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageLocations);
  const parsed = schema.safeParse({ code: formData.get("code"), name: formData.get("name"), description: formData.get("description") });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { error } = await supabase.from("inventory_locations").insert(parsed.data);
  if (error) return fail(error);
  revalidatePath("/locations");
  return { ok: true, message: `${parsed.data.code} added.` };
}

export async function setLocationActive(id: string, isActive: boolean): Promise<void> {
  await requireRole(CAN.manageLocations);
  const supabase = await createClient();
  const { error } = await supabase.from("inventory_locations").update({ is_active: isActive }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/locations");
}
