"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth/current-user";
import { CAN } from "@/lib/auth/permissions";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const opt = (max = 200) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(max).nullable());

const fields = {
  sku: opt(60),
  name: z.string().trim().min(1, "Enter the product name.").max(200),
  category_id: z.uuid("Choose a category."),
  brand: opt(),
  model: opt(),
  part_number: opt(),
  unit_id: z.uuid("Choose a unit."),
  minimum_stock: z.preprocess((v) => (v === "" || v === null ? null : v), z.coerce.number().min(0).nullable()),
  description: opt(2000),
};
const createSchema = z.object({ tracking_type: z.enum(["bulk", "serial", "license", "non_stock"]), ...fields });
const updateSchema = z.object({ id: z.uuid(), is_active: z.boolean(), ...fields });
const read = (f: FormData) => Object.fromEntries([...f.keys()].map((k) => [k, f.get(k)]));

export async function createProduct(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageProducts);
  const parsed = createSchema.safeParse(read(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { error } = await supabase.from("products").insert(parsed.data);
  if (error) return fail(error);
  revalidatePath("/products");
  return { ok: true, message: `${parsed.data.name} added.` };
}

export async function updateProduct(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageProducts);
  const parsed = updateSchema.safeParse({ ...read(formData), is_active: formData.get("is_active") === "on" });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const { id, ...values } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("products").update(values).eq("id", id);
  if (error) return fail(error);
  revalidatePath("/products");
  redirect("/products");
}
