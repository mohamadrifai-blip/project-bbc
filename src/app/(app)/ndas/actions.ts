"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth/current-user";
import { CAN } from "@/lib/auth/permissions";
import { fail, type ActionResult } from "@/lib/errors";
import { ndaDateProblem } from "@/lib/ndas";
import { createClient } from "@/lib/supabase/server";

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const text = (max = 2000) => z.preprocess(blank, z.string().trim().max(max).nullable());
const optId = z.preprocess(blank, z.uuid().nullable());
const optDate = z.preprocess(blank, z.iso.date().nullable());

const schema = z.object({
  direction: z.enum(["incoming", "outgoing"], { error: "Choose incoming or outgoing." }),
  nda_type: z.enum(["mutual", "one_way"], { error: "Choose mutual or one-way." }),
  company_id: z.uuid("Choose our company."),
  counterparty_name: z.string().trim().min(1, "Enter the other party.").max(200),
  vendor_id: optId,
  counterparty_contact: text(300),
  purpose: z.string().trim().min(1, "Describe the purpose.").max(2000),
  project_id: optId,
  requested_by: optId,
  owner_id: optId,
  status: z.enum(["draft", "in_review", "awaiting_signature", "signed", "terminated", "cancelled"]),
  signed_date: optDate,
  effective_date: optDate,
  expiry_date: optDate,
  confidentiality_months: z.preprocess(blank, z.coerce.number().int("Use whole months.").positive("Use more than 0 months.").max(1200).nullable()),
  governing_law: text(200),
  our_signatory: text(200),
  counterparty_signatory: text(200),
  termination_date: optDate,
  notes: text(),
});

function parse(formData: FormData) {
  const p = schema.safeParse(Object.fromEntries(Object.keys(schema.shape).map((k) => [k, formData.get(k)])));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Check the form." };
  // A termination date belongs only to a terminated NDA.
  const data = { ...p.data, termination_date: p.data.status === "terminated" ? p.data.termination_date : null };
  const problem = ndaDateProblem(data);
  return problem ? { error: problem } : { data };
}

export async function createNda(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageNdas);
  const p = parse(formData);
  if (!p.data) return fail(p.error);
  const supabase = await createClient();
  const { data, error } = await supabase.from("ndas").insert(p.data).select("id").single();
  if (error) return fail(error);
  revalidatePath("/ndas");
  revalidatePath("/");
  redirect(`/ndas/${data.id}`);
}

export async function updateNda(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.manageNdas);
  const p = parse(formData);
  if (!p.data) return fail(p.error);
  const supabase = await createClient();
  const { data, error } = await supabase.from("ndas").update(p.data).eq("id", id).select("id");
  if (error) return fail(error);
  if (!data.length) return fail("You cannot change this NDA.");
  revalidatePath("/ndas");
  revalidatePath(`/ndas/${id}`);
  revalidatePath("/");
  return { ok: true, message: "Saved." };
}
