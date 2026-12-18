"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth/current-user";
import { CAN } from "@/lib/auth/permissions";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

// A field the form does not send (undefined) is as empty as a blank one.
const opt = (max = 500) => z.preprocess((v) => (v === undefined || (typeof v === "string" && v.trim() === "") ? null : v), z.string().trim().max(max).nullable());

const vendorFields = {
  name: z.string().trim().min(1, "Enter the vendor name.").max(200),
  legal_name: opt(200),
  vendor_type: z.enum(["principal", "distributor", "reseller", "service_provider", "logistics"]),
  country_code: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : typeof v === "string" ? v.trim().toUpperCase() : v),
    z.string().regex(/^[A-Z]{2}$/, "Use a 2-letter country code.").nullable(),
  ),
  address: opt(),
  website: opt(200),
  email: z.preprocess((v) => (v === "" ? null : v), z.email("Enter a valid email.").nullable()),
  phone: opt(50),
  tax_id: opt(50),
  payment_terms: opt(200),
  default_currency_code: z.preprocess((v) => (v === "" ? null : v), z.string().length(3).nullable()),
  notes: opt(2000),
};

const createSchema = z.object({
  vendor_code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{2,20}$/, "Code: 2–20 letters, digits or dashes."),
  ...vendorFields,
});
const updateSchema = z.object({ id: z.uuid(), status: z.enum(["active", "inactive", "blocked"]), ...vendorFields });

const read = (f: FormData) => Object.fromEntries([...f.keys()].map((k) => [k, f.get(k)]));

export async function createVendor(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageVendors);
  const parsed = createSchema.safeParse(read(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();

  if (formData.get("confirm_new") !== "on") {
    const { data: similar } = await supabase.rpc("find_similar_vendors", { p_name: parsed.data.name });
    if (similar?.length) {
      const names = similar.map((v) => `${v.name} (${v.vendor_code})`).join(", ");
      return fail(`Similar vendors already exist: ${names}. If this is a different vendor, tick "This is a new vendor" and save again.`);
    }
  }

  const { data, error } = await supabase.from("vendors").insert(parsed.data).select("id").single();
  if (error) return fail(error);
  const categoryIds = formData.getAll("category_ids").map(String);
  if (categoryIds.length) {
    const { error: e } = await supabase.from("vendor_categories").insert(categoryIds.map((category_id) => ({ vendor_id: data.id, category_id })));
    if (e) return fail(e);
  }
  redirect(`/vendors/${data.id}`);
}

export async function updateVendor(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageVendors);
  const parsed = updateSchema.safeParse(read(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const { id, ...values } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("vendors").update(values).eq("id", id);
  if (error) return fail(error);

  const categories = formData.getAll("category_ids").map(String);
  const { data: current } = await supabase.from("vendor_categories").select("category_id").eq("vendor_id", id);
  const before = new Set((current ?? []).map((c) => c.category_id));
  const add = categories.filter((c) => !before.has(c));
  const remove = [...before].filter((c) => !categories.includes(c));
  if (remove.length) {
    const { error: e } = await supabase.from("vendor_categories").delete().eq("vendor_id", id).in("category_id", remove);
    if (e) return fail(e);
  }
  if (add.length) {
    const { error: e } = await supabase.from("vendor_categories").insert(add.map((category_id) => ({ vendor_id: id, category_id })));
    if (e) return fail(e);
  }
  revalidatePath(`/vendors/${id}`);
  return { ok: true };
}

const contactSchema = z.object({
  name: z.string().trim().min(1, "Enter the contact's name.").max(120),
  job_title: opt(120),
  email: z.preprocess((v) => (v === "" ? null : v), z.email("Enter a valid email.").nullable()),
  phone: opt(50),
  is_primary: z.boolean(),
});

export async function addContact(vendorId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageVendors);
  const parsed = contactSchema.safeParse({ ...read(formData), is_primary: formData.get("is_primary") === "on" });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  if (parsed.data.is_primary) {
    await supabase.from("vendor_contacts").update({ is_primary: false }).eq("vendor_id", vendorId).eq("is_primary", true);
  }
  const { error } = await supabase.from("vendor_contacts").insert({ vendor_id: vendorId, ...parsed.data });
  if (error) return fail(error);
  revalidatePath(`/vendors/${vendorId}`);
  return { ok: true, message: "Contact added." };
}

export async function updateContact(vendorId: string, contactId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageVendors);
  const parsed = contactSchema.safeParse({ ...read(formData), is_primary: formData.get("is_primary") === "on" });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  if (parsed.data.is_primary) {
    await supabase.from("vendor_contacts").update({ is_primary: false }).eq("vendor_id", vendorId).eq("is_primary", true).neq("id", contactId);
  }
  const { error } = await supabase.from("vendor_contacts").update(parsed.data).eq("id", contactId).eq("vendor_id", vendorId);
  if (error) return fail(error);
  revalidatePath(`/vendors/${vendorId}`);
  return { ok: true, message: "Contact saved." };
}

export async function removeContact(vendorId: string, contactId: string): Promise<void> {
  await requireRole(CAN.manageVendors);
  const supabase = await createClient();
  const { error } = await supabase.from("vendor_contacts").delete().eq("id", contactId);
  if (error) throw new Error(error.message);
  revalidatePath(`/vendors/${vendorId}`);
}

const bankSchema = z.object({
  bank_name: z.string().trim().min(1, "Enter the bank name.").max(200),
  account_name: z.string().trim().min(1, "Enter the account name.").max(200),
  account_number: z.string().trim().min(1, "Enter the account number.").max(50),
  swift_code: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : typeof v === "string" ? v.trim().toUpperCase() : v),
    z.string().regex(/^[A-Z0-9]{8}([A-Z0-9]{3})?$/, "SWIFT codes have 8 or 11 characters.").nullable(),
  ),
  bank_address: opt(500),
  currency_code: z.string().length(3, "Choose a currency."),
});

export async function addBankAccount(vendorId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageVendors);
  const parsed = bankSchema.safeParse(read(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { error } = await supabase.from("vendor_bank_accounts").insert({ vendor_id: vendorId, ...parsed.data });
  if (error) return fail(error);
  revalidatePath(`/vendors/${vendorId}`);
  return { ok: true, message: "Bank account added." };
}

export async function updateBankAccount(vendorId: string, accountId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageVendors);
  const parsed = bankSchema.safeParse(read(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { error } = await supabase.from("vendor_bank_accounts").update(parsed.data).eq("id", accountId).eq("vendor_id", vendorId);
  if (error) return fail(error);
  revalidatePath(`/vendors/${vendorId}`);
  return { ok: true, message: "Bank account saved." };
}

export async function setBankAccountActive(vendorId: string, accountId: string, isActive: boolean): Promise<void> {
  await requireRole(CAN.manageVendors);
  const supabase = await createClient();
  const { error } = await supabase.from("vendor_bank_accounts").update({ is_active: isActive }).eq("id", accountId);
  if (error) throw new Error(error.message);
  revalidatePath(`/vendors/${vendorId}`);
}

const locationSchema = z.object({
  location_type: z.enum(["branch", "warehouse", "office", "other"], "Choose a location type."),
  name: z.string().trim().min(1, "Enter a name for the location.").max(120),
  country_code: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : typeof v === "string" ? v.trim().toUpperCase() : v),
    z.string().regex(/^[A-Z]{2}$/, "Choose a country.").nullable(),
  ),
  address: opt(500),
  phone: opt(50),
});

export async function addLocation(vendorId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageVendors);
  const parsed = locationSchema.safeParse(read(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { error } = await supabase.from("vendor_locations").insert({ vendor_id: vendorId, ...parsed.data });
  if (error) return fail(error);
  revalidatePath(`/vendors/${vendorId}`);
  return { ok: true, message: "Location added." };
}

export async function removeLocation(vendorId: string, locationId: string): Promise<void> {
  await requireRole(CAN.manageVendors);
  const supabase = await createClient();
  const { error } = await supabase.from("vendor_locations").delete().eq("id", locationId);
  if (error) throw new Error(error.message);
  revalidatePath(`/vendors/${vendorId}`);
}

const offeringSchema = z.object({
  product_id: z.uuid("Choose a product."),
  vendor_part_number: opt(100),
  notes: opt(500),
});

export async function addOffering(vendorId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageVendors);
  const parsed = offeringSchema.safeParse(read(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { error } = await supabase.from("vendor_products").insert({ vendor_id: vendorId, ...parsed.data });
  if (error?.code === "23505") return fail("This vendor already offers that product.");
  if (error) return fail(error);
  revalidatePath(`/vendors/${vendorId}`);
  revalidatePath(`/products/${parsed.data.product_id}`);
  return { ok: true, message: "Product added." };
}

export async function removeOffering(vendorId: string, offeringId: string): Promise<void> {
  await requireRole(CAN.manageVendors);
  const supabase = await createClient();
  const { data, error } = await supabase.from("vendor_products").delete().eq("id", offeringId).select("product_id").maybeSingle();
  if (error) throw new Error(error.message);
  revalidatePath(`/vendors/${vendorId}`);
  if (data) revalidatePath(`/products/${data.product_id}`);
}
