"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth/current-user";
import { CAN } from "@/lib/auth/permissions";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const text = (max = 2000) => z.preprocess(blank, z.string().trim().max(max).nullable());
const optId = z.preprocess(blank, z.uuid().nullable());
const optDate = z.preprocess(blank, z.iso.date().nullable());
const read = (f: FormData, keys: string[]) => Object.fromEntries(keys.map((k) => [k, f.get(k)]));

const details = {
  vendor_id: optId,
  license_reference: text(200),
  license_type: z.enum(["subscription", "maintenance", "perpetual"], { error: "Choose the license type." }),
  quantity_seats: z.preprocess(blank, z.coerce.number().int("Seats are a whole number.").positive("Seats must be more than 0.").nullable()),
  start_date: optDate,
  renewal_terms: text(),
  renewal_period_months: z.preprocess(blank, z.coerce.number().int().positive("The renewal period must be more than 0.").nullable()),
  owner_id: optId,
  project_id: optId,
  client_reference: text(200),
  status: z.enum(["pending_activation", "active", "cancelled"]),
  credential_reference: text(500),
  notes: text(),
};
const createSchema = z.object({ product_id: z.uuid("Choose a license product."), expiry_date: optDate, ...details });
const updateSchema = z.object(details).omit({ license_type: true });

function done(id: string, message: string): ActionResult {
  revalidatePath("/licenses");
  revalidatePath(`/licenses/${id}`);
  revalidatePath("/");
  return { ok: true, message };
}

export async function createLicense(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageLicenses);
  const p = createSchema.safeParse(read(formData, Object.keys(createSchema.shape)));
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Check the form.");
  if (p.data.license_type !== "perpetual" && !p.data.expiry_date) return fail("Enter the expiry date. Only a perpetual license has none.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("licenses")
    .insert({ ...p.data, expiry_date: p.data.license_type === "perpetual" ? null : p.data.expiry_date })
    .select("id")
    .single();
  if (error) return fail(error);
  redirect(`/licenses/${data.id}`);
}

/** The type and expiry are fixed after creation; the expiry changes by renewal. */
export async function updateLicense(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageLicenses);
  const p = updateSchema.safeParse(read(formData, Object.keys(updateSchema.shape)));
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("licenses").update(p.data).eq("id", id).select("id");
  if (error) return fail(error);
  if (!data.length) return fail("You cannot change this license.");
  return done(id, "Saved.");
}

const renewSchema = z.object({
  new_expiry_date: z.iso.date("Enter the new expiry date."),
  renewal_date: optDate,
  purchase_order_id: optId,
  renewal_cost: z.preprocess(blank, z.coerce.number().nonnegative("The cost cannot be negative.").nullable()),
  currency_code: z.preprocess(blank, z.string().length(3).nullable()),
  notes: text(),
});

export async function renewLicense(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageLicenses);
  const p = renewSchema.safeParse(read(formData, Object.keys(renewSchema.shape)));
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Check the form.");
  const d = p.data;
  if ((d.renewal_cost == null) !== (d.currency_code == null)) return fail("Enter the renewal cost with its currency, or neither.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("renew_license", {
    p_license_id: id, p_new_expiry_date: d.new_expiry_date, p_renewal_date: d.renewal_date as string,
    p_purchase_order_id: d.purchase_order_id as string, p_renewal_cost: d.renewal_cost as number,
    p_currency_code: d.currency_code as string, p_notes: d.notes as string,
  });
  return error ? fail(error) : done(id, "Renewed.");
}

/** "Start renewal": a draft requirement for the same product, so a paid renewal goes through PR and PO (D-24). */
export async function startRenewal(id: string): Promise<ActionResult> {
  await requireRole(CAN.manageLicenses);
  const supabase = await createClient();
  const { data: l } = await supabase
    .from("licenses")
    .select("id, project_id, license_reference, quantity_seats, expiry_date, renewal_terms, products(id, name, category_id, unit_id)")
    .eq("id", id)
    .maybeSingle();
  if (!l?.products) return fail("The license does not exist.");
  const { data: req, error } = await supabase
    .from("requirements")
    .insert({
      title: `Renewal: ${l.products.name}${l.license_reference ? ` (${l.license_reference})` : ""}`,
      description: [`Renewal of license ${l.license_reference ?? l.id}.`, l.renewal_terms && `Terms: ${l.renewal_terms}`].filter(Boolean).join("\n"),
      project_id: l.project_id,
      is_internal: !l.project_id,
      required_by_date: l.expiry_date,
    })
    .select("id")
    .single();
  if (error) return fail(error);
  const { error: itemError } = await supabase.from("requirement_items").insert({
    requirement_id: req.id, line_no: 1, product_id: l.products.id, category_id: l.products.category_id,
    description: `${l.products.name} renewal`, quantity: l.quantity_seats ?? 1, unit_id: l.products.unit_id,
  });
  if (itemError) return fail(itemError);
  redirect(`/requirements/${req.id}`);
}

const credentialSchema = z.object({
  label: z.string().trim().min(1, "Give the credential a label.").max(200),
  username: text(200),
  secret: z.string().max(4000),
});

export async function saveCredential(licenseId: string, credentialId: string | null, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageLicenses);
  const p = credentialSchema.safeParse(read(formData, ["label", "username", "secret"]));
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_license_credential", {
    p_id: credentialId as string, p_license_id: licenseId, p_label: p.data.label, p_username: p.data.username as string, p_secret: p.data.secret,
  });
  return error ? fail(error) : done(licenseId, credentialId ? "Credential updated." : "Credential stored.");
}

/** Returns the secret to the browser of an allowed role; the database writes the audit row (D-23, Q-8). */
export async function revealCredential(credentialId: string): Promise<{ secret: string } | { error: string }> {
  await requireRole(CAN.revealCredentials);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("reveal_license_credential", { p_id: credentialId });
  if (error) {
    const r = fail(error);
    return { error: r.ok ? "" : r.error };
  }
  return { secret: data ?? "" };
}
