"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth/current-user";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const optText = (max = 2000) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(max).nullable());
const optDate = z.preprocess((v) => (v === "" ? null : v), z.iso.date().nullable());
const money = z.preprocess((v) => (v === "" || v === null ? 0 : v), z.coerce.number().min(0, "Amounts cannot be negative."));
const optMoney = z.preprocess((v) => (v === "" || v === null ? null : v), z.coerce.number().min(0).nullable());

const headerFields = {
  rfq_id: z.preprocess((v) => (v === "" ? null : v), z.uuid().nullable()),
  vendor_quotation_number: optText(100),
  quotation_date: z.iso.date("Enter the quotation date."),
  valid_until: optDate,
  currency_code: z.string().length(3, "Choose a currency."),
  discount_amount: money,
  tax_amount: money,
  shipping_amount: money,
  other_costs: money,
  stated_total_amount: optMoney,
  payment_terms: optText(500),
  delivery_lead_time: optText(200),
  lead_time_days: z.preprocess((v) => (v === "" || v === null ? null : v), z.coerce.number().int().min(0).nullable()),
  warranty_terms: optText(500),
  incoterm: z.preprocess((v) => (v === "" ? null : v), z.enum(["EXW", "FCA", "FOB", "CFR", "CIF", "CPT", "CIP", "DAP", "DPU", "DDP"]).nullable()),
  incoterm_place: optText(100),
  vendor_sales_reference: optText(100),
  commercial_notes: optText(),
};
const headerSchema = z.object(headerFields);

const lineSchema = z.object({
  requirement_item_id: z.preprocess((v) => (v === "" || v == null ? null : v), z.uuid().nullable()),
  category_id: z.uuid("Choose a category."),
  unit_id: z.uuid("Choose a unit."),
  description: z.string().trim().min(1, "Describe each line.").max(500),
  specifications: optText(),
  quantity: z.coerce.number({ error: "Enter a quantity." }).positive("Quantities must be more than 0."),
  unit_price: z.coerce.number({ error: "Enter a unit price." }).min(0, "Prices cannot be negative."),
  discount_amount: money,
});

const read = (f: FormData, keys: string[], prefix = "") => Object.fromEntries(keys.map((k) => [k, f.get(prefix + k)]));
const HEADER_KEYS = Object.keys(headerFields);
const LINE_KEYS = Object.keys(lineSchema.shape);

/** New quotation: the header plus one line per requirement item the vendor quoted. */
export async function createQuotation(requirementId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const vendorId = z.uuid().safeParse(formData.get("vendor_id"));
  if (!vendorId.success) return fail("Choose a vendor.");
  const header = headerSchema.safeParse(read(formData, HEADER_KEYS));
  if (!header.success) return fail(header.error.issues[0]?.message ?? "Check the form.");

  const lines = [];
  for (const itemId of formData.getAll("include").map(String)) {
    const line = lineSchema.safeParse({ ...read(formData, LINE_KEYS, `${itemId}.`), requirement_item_id: itemId });
    if (!line.success) return fail(line.error.issues[0]?.message ?? "Check the lines.");
    lines.push(line.data);
  }
  if (lines.length === 0) return fail("Tick at least one item the vendor quoted.");

  const supabase = await createClient();
  const { data: quotation, error } = await supabase
    .from("quotations")
    .insert({ requirement_id: requirementId, vendor_id: vendorId.data, ...header.data })
    .select("id")
    .single();
  if (error) return fail(error.code === "23503" ? "The RFQ must be for this vendor." : error);
  const { error: linesError } = await supabase
    .from("quotation_items")
    .insert(lines.map((l, i) => ({ quotation_id: quotation.id, line_no: i + 1, ...l })));
  if (linesError) return fail(linesError);
  revalidatePath(`/requirements/${requirementId}`);
  redirect(`/quotations/${quotation.id}`);
}

export async function updateQuotation(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const header = headerSchema.safeParse(read(formData, HEADER_KEYS));
  if (!header.success) return fail(header.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("quotations").update(header.data).eq("id", id).select("id");
  if (error) return fail(error.code === "23503" ? "The RFQ must be for this vendor." : error);
  if (!data.length) return fail("Only the active revision can be edited.");
  revalidatePath(`/quotations/${id}`);
  return { ok: true };
}

export async function addLine(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const line = lineSchema.safeParse(read(formData, LINE_KEYS));
  if (!line.success) return fail(line.error.issues[0]?.message ?? "Check the line.");
  const supabase = await createClient();
  const { data: last } = await supabase
    .from("quotation_items")
    .select("line_no")
    .eq("quotation_id", id)
    .order("line_no", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase.from("quotation_items").insert({ quotation_id: id, line_no: (last?.line_no ?? 0) + 1, ...line.data });
  if (error) return fail(error);
  revalidatePath(`/quotations/${id}`);
  return { ok: true, message: "Line added." };
}

const priceSchema = lineSchema.pick({ quantity: true, unit_price: true, discount_amount: true });

export async function updateLinePrice(id: string, lineId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const parsed = priceSchema.safeParse(read(formData, ["quantity", "unit_price", "discount_amount"]));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the line.");
  const supabase = await createClient();
  const { error } = await supabase.from("quotation_items").update(parsed.data).eq("id", lineId);
  if (error) return fail(error.code === "23514" ? { code: "23514", message: "The discount is larger than the line, or this revision is locked." } : error);
  revalidatePath(`/quotations/${id}`);
  return { ok: true };
}

export async function removeLine(id: string, lineId: string): Promise<void> {
  await requireRole(["procurement"]);
  const supabase = await createClient();
  const { error } = await supabase.from("quotation_items").delete().eq("id", lineId);
  if (error) throw new Error(error.message);
  revalidatePath(`/quotations/${id}`);
}

export async function reviseQuotation(id: string): Promise<void> {
  await requireRole(["procurement"]);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_quotation_revision", { p_id: id });
  if (error) throw new Error(error.message);
  redirect(`/quotations/${data}`);
}

export async function withdrawQuotation(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(["procurement"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("withdraw_quotation", { p_id: id, p_reason: String(formData.get("reason") ?? "") });
  if (error) return fail(error);
  revalidatePath(`/quotations/${id}`);
  return { ok: true, message: "Withdrawn." };
}
