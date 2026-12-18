"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/current-user";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const name = z.string().trim().min(1, "Enter a name.").max(100);

const schemas = {
  departments: z.object({ name }),
  categories: z.object({ name }),
  technology_categories: z.object({ name }),
  units: z.object({ code: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{1,20}$/, "Unit code: lowercase letters, digits or _."), name }),
  currencies: z.object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use the 3-letter ISO code, e.g. JPY."),
    name,
    minor_unit: z.coerce.number().int().min(0).max(4),
  }),
} as const;

export type ListKind = keyof typeof schemas;

function revalidate() {
  revalidatePath("/settings/lists");
}

export async function addListItem(kind: ListKind, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["admin"]);
  const parsed = schemas[kind].safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { error } = await supabase.from(kind).insert(parsed.data as never);
  if (error) return fail(error);
  revalidate();
  return { ok: true, message: "Added." };
}

/** Lists are never deleted once used: they are deactivated so old records keep their values. */
export async function setListItemActive(kind: ListKind, key: string, isActive: boolean): Promise<void> {
  await requireRole(["admin"]);
  const supabase = await createClient();
  const { error } =
    kind === "currencies"
      ? await supabase.from("currencies").update({ is_active: isActive }).eq("code", key)
      : await supabase.from(kind).update({ is_active: isActive }).eq("id", key);
  if (error) throw new Error(error.message);
  revalidate();
}
