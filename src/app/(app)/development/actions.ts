"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth/current-user";
import { CAN, DEV_ROLES } from "@/lib/auth/permissions";
import { dev } from "@/lib/development-data";
import { fail, type ActionResult } from "@/lib/errors";
import { todayJakarta } from "@/lib/format";
import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

/*
 * Technology Development writes. The database is the guard: RLS, column grants and the workflow functions
 * (02_SYSTEM_DESIGN.md §2) decide who may do what; these actions only shape the input and say what happened.
 */

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const text = (max = 4000) => z.preprocess(blank, z.string().trim().max(max).nullable());
const need = (message: string, max = 200) => z.string({ error: message }).trim().min(1, message).max(max);
const optId = z.preprocess(blank, z.uuid().nullable());
const optDate = z.preprocess(blank, z.iso.date("Enter a valid date.").nullable());
const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === "1", z.boolean());
const weight = z.preprocess(blank, z.coerce.number().positive("Use a weight above 0.").max(999).nullable());
// datetime-local gives the user's clock; the business time zone is Asia/Jakarta (D-44).
const when = z.string({ error: "Enter the date and time." }).regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Enter the date and time.").transform((v) => `${v}:00+07:00`);

function parse<S extends z.ZodObject>(schema: S, formData: FormData): { data: z.infer<S> } | { error: string } {
  const p = schema.safeParse(Object.fromEntries(Object.keys(schema.shape).map((k) => [k, formData.get(k)])));
  return p.success ? { data: p.data } : { error: p.error.issues[0]?.message ?? "Check the form." };
}

function refresh(id: string) {
  revalidatePath(dev(id), "layout");
  revalidatePath("/development");
  revalidatePath("/development/initiatives");
  revalidatePath("/");
}

async function guard() {
  await requireRole(DEV_ROLES);
  return createClient();
}

const ok = (id: string, message = "Saved."): ActionResult => {
  refresh(id);
  return { ok: true, message };
};

// Initiatives ----------------------------------------------------------------------------

const detailsSchema = z.object({
  title: need("Give the initiative a name."),
  business_objective: need("Say why this initiative exists.", 2000),
  description: text(),
  technology_category_id: optId,
  department_id: optId,
  priority: z.enum(["low", "normal", "high", "urgent"]),
  project_owner_id: optId,
  rnd_owner_id: optId,
  technical_pic_id: optId,
  start_date: optDate,
  target_completion_date: optDate,
  is_restricted: checkbox,
});

function datesProblem(d: { start_date: string | null; target_completion_date: string | null }) {
  return d.start_date && d.target_completion_date && d.target_completion_date < d.start_date ? "The target completion date is before the start date." : null;
}

export async function createInitiative(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.createInitiatives);
  const p = parse(
    detailsSchema.extend({
      development_type: z.enum(["internal", "vendor_assisted", "vendor_poc", "joint"], { error: "Choose the development type." }),
      use_template: checkbox,
      vendor_id: optId,
      vendor_role: z.enum(["poc_supplier", "developer", "partner", "supplier"]).catch("poc_supplier"),
      vendor_contact_id: optId,
    }),
    formData,
  );
  if ("error" in p) return fail(p.error);
  const d = p.data;
  if (!d.project_owner_id && !d.rnd_owner_id && !d.technical_pic_id) return fail("Choose at least one owner.");
  const problem = datesProblem(d);
  if (problem) return fail(problem);
  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("create_initiative", {
    p_title: d.title,
    p_business_objective: d.business_objective,
    p_development_type: d.development_type,
    p_priority: d.priority,
    p_description: d.description ?? undefined,
    p_technology_category_id: d.technology_category_id ?? undefined,
    p_department_id: d.department_id ?? undefined,
    p_project_owner_id: d.project_owner_id ?? undefined,
    p_rnd_owner_id: d.rnd_owner_id ?? undefined,
    p_technical_pic_id: d.technical_pic_id ?? undefined,
    p_start_date: d.start_date ?? undefined,
    p_target_completion_date: d.target_completion_date ?? undefined,
    p_is_restricted: d.is_restricted,
    p_template_ids: d.use_template ? undefined : [],
  });
  if (error) return fail(error);
  const notes: string[] = [];
  if (d.vendor_id) {
    const { error: e } = await supabase.from("initiative_vendors").insert({ initiative_id: id, vendor_id: d.vendor_id, vendor_role: d.vendor_role, vendor_contact_id: d.vendor_contact_id });
    if (e) notes.push("the vendor could not be added");
  }
  const isId = (v: FormDataEntryValue) => z.uuid().safeParse(v).success;
  const links = [
    ...formData.getAll("project_ids").filter(isId).map((v) => ({ initiative_id: id, project_id: String(v) })),
    ...formData.getAll("requirement_ids").filter(isId).map((v) => ({ initiative_id: id, requirement_id: String(v) })),
  ];
  if (links.length) {
    const { error: e } = await supabase.from("initiative_links").insert(links);
    if (e) notes.push("some links could not be added");
  }
  refresh(id);
  redirect(`${dev(id)}${notes.length ? `?note=${encodeURIComponent(`Created, but ${notes.join(" and ")}.`)}` : ""}`);
}

export async function updateInitiative(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(detailsSchema, formData);
  if ("error" in p) return fail(p.error);
  if (!p.data.project_owner_id && !p.data.rnd_owner_id && !p.data.technical_pic_id) return fail("Keep at least one owner.");
  const problem = datesProblem(p.data);
  if (problem) return fail(problem);
  const { data, error } = await supabase.from("initiatives").update(p.data).eq("id", id).select("id");
  if (error) return fail(error);
  if (!data.length) return fail("Only the owners can change an active or paused initiative.");
  return ok(id);
}

export async function setInitiativeStatus(id: string, status: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(z.object({ reason: text(2000), outcome: text(40), outcome_notes: text(), completion_date: optDate }), formData);
  if ("error" in p) return fail(p.error);
  const { error } = await supabase.rpc("set_initiative_status", {
    p_id: id,
    p_status: status,
    p_reason: p.data.reason ?? undefined,
    p_outcome: p.data.outcome ?? undefined,
    p_outcome_notes: p.data.outcome_notes ?? undefined,
    p_completion_date: p.data.completion_date ?? undefined,
  });
  if (error) return fail(error);
  return ok(id, "Status changed.");
}

export async function moveStage(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(z.object({ stage: need("Choose the stage.", 40), reason: text(2000) }), formData);
  if ("error" in p) return fail(p.error);
  const { error } = await supabase.rpc("move_initiative_stage", { p_id: id, p_stage: p.data.stage, p_reason: p.data.reason ?? undefined });
  if (error) return fail(error);
  return ok(id, "Stage moved.");
}

export async function addMember(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(z.object({ user_id: z.uuid("Choose a person."), member_role: text(100) }), formData);
  if ("error" in p) return fail(p.error);
  const { error } = await supabase.from("initiative_members").insert({ initiative_id: id, ...p.data });
  if (error) return fail(error.code === "23505" ? "That person is already on the team." : error);
  return ok(id, "Added to the team.");
}

export async function removeMember(id: string, userId: string): Promise<void> {
  const supabase = await guard();
  await supabase.from("initiative_members").delete().eq("initiative_id", id).eq("user_id", userId);
  refresh(id);
}

export async function addVendor(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(z.object({ vendor_id: z.uuid("Choose the vendor."), vendor_role: z.enum(["poc_supplier", "developer", "partner", "supplier"]), vendor_contact_id: optId }), formData);
  if ("error" in p) return fail(p.error);
  const { error } = await supabase.from("initiative_vendors").insert({ initiative_id: id, ...p.data });
  if (error) return fail(error.code === "23505" ? "This vendor is already on the initiative." : error);
  return ok(id, "Vendor added.");
}

export async function withdrawVendor(id: string, linkId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(z.object({ reason: need("Give a reason.", 2000) }), formData);
  if ("error" in p) return fail(p.error);
  const { data, error } = await supabase.from("initiative_vendors").update({ status: "withdrawn", withdrawn_reason: p.data.reason }).eq("id", linkId).select("id");
  if (error) return fail(error);
  if (!data.length) return fail("Only the team or Procurement can change the vendors.");
  return ok(id, "Vendor withdrawn.");
}

const LINK_KINDS = ["project_id", "requirement_id", "rfq_id", "quotation_id", "purchase_request_id", "purchase_order_id", "asset_id"] as const;

export async function addRecordLink(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(z.object({ target: need("Choose a record.", 120), note: text(500) }), formData);
  if ("error" in p) return fail(p.error);
  const [kind, targetId] = p.data.target.split(":");
  if (!(LINK_KINDS as readonly string[]).includes(kind) || !z.uuid().safeParse(targetId).success) return fail("Choose a record.");
  const row: Database["public"]["Tables"]["initiative_links"]["Insert"] = { initiative_id: id, note: p.data.note };
  row[kind as (typeof LINK_KINDS)[number]] = targetId;
  const { error } = await supabase.from("initiative_links").insert(row);
  if (error) return fail(error.code === "23505" ? "That record is already linked." : error);
  return ok(id, "Linked.");
}

export async function removeRecordLink(id: string, linkId: string): Promise<void> {
  const supabase = await guard();
  await supabase.from("initiative_links").delete().eq("id", linkId);
  refresh(id);
}

export async function requestAcceptance(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const { error } = await supabase.rpc("request_acceptance", { p_id: id, p_note: String(formData.get("note") ?? "").trim() || undefined });
  if (error) return fail(error);
  return ok(id, "Acceptance requested. Management has been notified.");
}

export async function decideAcceptance(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(z.object({ decision: z.enum(["accepted", "accepted_with_conditions", "rejected"], { error: "Choose a decision." }), conditions: text(), reason: text(), document_id: optId }), formData);
  if ("error" in p) return fail(p.error);
  const { error } = await supabase.rpc("decide_acceptance", {
    p_id: id,
    p_decision: p.data.decision,
    p_conditions: p.data.conditions ?? undefined,
    p_reason: p.data.reason ?? undefined,
    p_document_id: p.data.document_id ?? undefined,
  });
  if (error) return fail(error);
  return ok(id, "Decision recorded. The owners have been notified.");
}

export async function recordHandover(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(
    z.object({ recipient_type: z.enum(["project", "client", "internal_team"]), handover_date: optDate, project_id: optId, recipient_name: text(200), department_id: optId, note: text() }),
    formData,
  );
  if ("error" in p) return fail(p.error);
  const d = p.data;
  const { error } = await supabase.rpc("record_handover", {
    p_id: id,
    p_recipient_type: d.recipient_type,
    p_handover_date: d.handover_date ?? todayJakarta(),
    p_project_id: d.project_id ?? undefined,
    p_recipient_name: d.recipient_name ?? undefined,
    p_department_id: d.department_id ?? undefined,
    p_note: d.note ?? undefined,
  });
  if (error) return fail(error);
  return ok(id, "Handover recorded.");
}

// Milestones -----------------------------------------------------------------------------

const milestoneSchema = z.object({
  title: need("Name the milestone."),
  description: text(),
  stage_code: text(40),
  owner_id: z.uuid("Choose the owner."),
  weight: weight,
  evidence_required: checkbox,
});

export async function addMilestone(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(milestoneSchema.extend({ planned_start: optDate, planned_end: optDate, depends_on: optId }), formData);
  if ("error" in p) return fail(p.error);
  const { depends_on, weight: w, ...d } = p.data;
  if (d.planned_start && d.planned_end && d.planned_end < d.planned_start) return fail("The planned end is before the planned start.");
  const { data: last } = await supabase.from("milestones").select("sort_order").eq("initiative_id", id).order("sort_order", { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await supabase
    .from("milestones")
    .insert({ initiative_id: id, ...d, weight: w ?? 1, sort_order: (last?.sort_order ?? 0) + 1 })
    .select("id")
    .single();
  if (error) return fail(error);
  if (depends_on) {
    const { error: e } = await supabase.from("milestone_dependencies").insert({ milestone_id: data.id, depends_on_id: depends_on });
    if (e) return fail(`Milestone added, but the dependency was refused: ${e.message}`);
  }
  return ok(id, "Milestone added.");
}

export async function updateMilestone(id: string, milestoneId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(milestoneSchema.extend({ planned_start: optDate, planned_end: optDate }), formData);
  if ("error" in p) return fail(p.error);
  const { weight: w, planned_start, planned_end, ...rest } = p.data;
  const { data: current } = await supabase.from("milestones").select("planned_end").eq("id", milestoneId).maybeSingle();
  // A planned end that already exists changes only through Re-plan, with a reason.
  const dates = current?.planned_end ? {} : { planned_start, planned_end };
  if (planned_start && planned_end && planned_end < planned_start) return fail("The planned end is before the planned start.");
  const { data, error } = await supabase.from("milestones").update({ ...rest, ...dates, weight: w ?? 1 }).eq("id", milestoneId).select("id");
  if (error) return fail(error);
  if (!data.length) return fail("Only the initiative team can change milestones.");
  return ok(id);
}

export async function replanMilestone(id: string, milestoneId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(z.object({ planned_start: optDate, planned_end: z.iso.date("Enter the planned end."), reason: text(2000) }), formData);
  if ("error" in p) return fail(p.error);
  const { error } = await supabase.rpc("replan_milestone", {
    p_id: milestoneId,
    p_planned_start: p.data.planned_start as string, // null keeps no start; the function accepts it
    p_planned_end: p.data.planned_end,
    p_reason: p.data.reason ?? undefined,
  });
  if (error) return fail(error);
  return ok(id, "Re-planned. The baseline is kept for the slip.");
}

export async function setMilestoneStatus(id: string, milestoneId: string, status: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(z.object({ actual_end: optDate, note: text(2000), evidence_id: optId }), formData);
  if ("error" in p) return fail(p.error);
  if (p.data.evidence_id) {
    const { data: doc } = await supabase.from("documents").select("description, related_action_item_id, related_issue_id").eq("id", p.data.evidence_id).maybeSingle();
    const { error } = await supabase.rpc("set_document_relations", {
      p_id: p.data.evidence_id,
      p_description: doc?.description ?? undefined,
      p_related_milestone_id: milestoneId,
      p_related_action_item_id: doc?.related_action_item_id ?? undefined,
      p_related_issue_id: doc?.related_issue_id ?? undefined,
    });
    if (error) return fail(error);
  }
  const { data: warning, error } = await supabase.rpc("set_milestone_status", {
    p_id: milestoneId,
    p_status: status,
    p_actual_end: p.data.actual_end ?? undefined,
    p_note: p.data.note ?? undefined,
  });
  if (error) return fail(error);
  return ok(id, warning ? `Status changed. Note: ${warning}.` : "Status changed.");
}

export async function addDependency(id: string, milestoneId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(z.object({ depends_on: z.uuid("Choose the milestone it waits for.") }), formData);
  if ("error" in p) return fail(p.error);
  const { error } = await supabase.from("milestone_dependencies").insert({ milestone_id: milestoneId, depends_on_id: p.data.depends_on });
  if (error) return fail(error.code === "23505" ? "That dependency exists already." : error);
  return ok(id, "Dependency added.");
}

export async function removeDependency(id: string, milestoneId: string, dependsOn: string): Promise<void> {
  const supabase = await guard();
  await supabase.from("milestone_dependencies").delete().eq("milestone_id", milestoneId).eq("depends_on_id", dependsOn);
  refresh(id);
}

// Tasks (existing action items, with an initiative) ---------------------------------------

const taskSchema = z.object({
  title: need("Enter what needs doing."),
  description: text(),
  assigned_to: z.uuid("Choose who does it."),
  start_date: optDate,
  due_date: optDate,
  priority: z.enum(["low", "normal", "high", "urgent"]),
  milestone_id: optId,
  responsible_party: z.enum(["internal", "vendor"]),
  vendor_contact_id: optId,
});

export async function createTask(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(taskSchema, formData);
  if ("error" in p) return fail(p.error);
  if (p.data.responsible_party === "vendor" && !p.data.vendor_contact_id) return fail("Choose the vendor contact who answers for it.");
  if (p.data.start_date && p.data.due_date && p.data.due_date < p.data.start_date) return fail("The due date is before the start date.");
  const { error } = await supabase.from("action_items").insert({ initiative_id: id, ...p.data, vendor_contact_id: p.data.responsible_party === "vendor" ? p.data.vendor_contact_id : null });
  if (error) return fail(error);
  revalidatePath("/action-items");
  return ok(id, "Task added. The assignee has been notified.");
}

export async function setTaskStatus(id: string, taskId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const { error } = await supabase.rpc("set_action_item_status", {
    p_id: taskId,
    p_status: String(formData.get("status") ?? ""),
    p_notes: String(formData.get("note") ?? ""),
  });
  if (error) return fail(error);
  revalidatePath("/action-items");
  revalidatePath(`/action-items/${taskId}`);
  return ok(id, "Status updated.");
}

// Progress logs (existing activities, with an initiative) ---------------------------------

export async function createLog(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(
    z.object({
      activity_type: z.enum(["progress_update", "vendor_discussion", "technical_decision", "meeting", "note"]),
      title: need("Give the entry a short title."),
      occurred_at: when,
      notes: need("Write what happened.", 8000),
      decisions: text(),
      milestone_id: optId,
      action_item_id: optId,
    }),
    formData,
  );
  if ("error" in p) return fail(p.error);
  const { error } = await supabase.from("activities").insert({ initiative_id: id, visibility: "internal", ...p.data });
  if (error) return fail(error);
  return ok(id, "Logged.");
}

// Sessions -------------------------------------------------------------------------------

export async function planSession(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(
    z.object({
      title: need("Give the session a title."),
      occurred_at: when,
      session_type: z.enum(["product_demo", "poc", "technical_test", "retest", "acceptance_test"]),
      vendor_id: optId,
      location: text(300),
      meeting_url: z.preprocess(blank, z.url({ protocol: /^https?$/, error: "Enter the meeting link as a web address." }).max(2000).nullable()),
      objectives: text(),
      milestone_id: optId,
    }),
    formData,
  );
  if ("error" in p) return fail(p.error);
  const d = p.data;
  const { data: sid, error } = await supabase.rpc("create_dev_session", {
    p_initiative_id: id,
    p_title: d.title,
    p_occurred_at: d.occurred_at,
    p_session_type: d.session_type,
    p_vendor_id: d.vendor_id ?? undefined,
    p_location: d.location ?? undefined,
    p_meeting_url: d.meeting_url ?? undefined,
    p_objectives: d.objectives ?? undefined,
    p_milestone_id: d.milestone_id ?? undefined,
  });
  if (error) return fail(error);
  refresh(id);
  redirect(`${dev(id)}/sessions/${sid}`);
}

export async function updateSession(id: string, sessionId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(
    z.object({
      location: text(300),
      meeting_url: z.preprocess(blank, z.url({ protocol: /^https?$/, error: "Enter the meeting link as a web address." }).max(2000).nullable()),
      objectives: text(),
      features_demonstrated: text(),
      technical_capabilities: text(),
      product_versions: text(1000),
      environment: text(1000),
    }),
    formData,
  );
  if ("error" in p) return fail(p.error);
  const { data, error } = await supabase.from("dev_sessions").update(p.data).eq("id", sessionId).select("id");
  if (error) return fail(error);
  if (!data.length) return fail("Only the initiative team can change this session.");
  return ok(id);
}

export async function setSessionStatus(id: string, sessionId: string, status: "held" | "cancelled", _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const { error } = await supabase.rpc("set_dev_session_status", { p_id: sessionId, p_status: status, p_reason: String(formData.get("reason") ?? "").trim() || undefined });
  if (error) return fail(error);
  return ok(id, status === "held" ? "Marked held. Record the verdicts, then evaluate." : "Session cancelled.");
}

export async function recordResult(id: string, sessionId: string, scenarioId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(
    z.object({ verdict: z.enum(["pass", "partial", "fail", "not_tested"], { error: "Choose a verdict." }), actual_result: text(), remarks: text(), evidence_document_id: optId }),
    formData,
  );
  if ("error" in p) return fail(p.error);
  if ((p.data.verdict === "fail" || p.data.verdict === "partial") && !p.data.actual_result) return fail("Say what happened: a fail or partial needs a note.");
  // Update the session's result if there is one, otherwise add it (an upsert would need update rights on the keys).
  const { data: updated, error } = await supabase.from("scenario_results").update(p.data).eq("session_id", sessionId).eq("scenario_id", scenarioId).select("id");
  if (error) return fail(error);
  if (!updated.length) {
    const { error: e } = await supabase.from("scenario_results").insert({ session_id: sessionId, scenario_id: scenarioId, ...p.data });
    if (e) return fail(e);
  }
  return ok(id);
}

export async function evaluateSession(id: string, sessionId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const { error } = await supabase.rpc("evaluate_session", { p_id: sessionId, p_summary: String(formData.get("summary") ?? "") });
  if (error) return fail(error);
  return ok(id, "Session evaluated. Its results now count for the criteria.");
}

export async function amendResult(id: string, resultId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(z.object({ verdict: z.enum(["pass", "partial", "fail", "not_tested"]), actual_result: text(), reason: need("Give a reason for amending.", 2000) }), formData);
  if ("error" in p) return fail(p.error);
  const { error } = await supabase.rpc("amend_scenario_result", {
    p_result_id: resultId,
    p_verdict: p.data.verdict,
    p_actual_result: p.data.actual_result ?? "",
    p_reason: p.data.reason,
  });
  if (error) return fail(error);
  return ok(id, "Result amended; the change is on the history.");
}

// Acceptance criteria --------------------------------------------------------------------

const criterionSchema = z.object({
  title: need("Name the criterion."),
  criterion_group: text(100),
  requirement_text: text(),
  expected_result: need("Write the expected result.", 4000),
  is_mandatory: checkbox,
  weight: weight,
});

export async function addCriterion(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(criterionSchema, formData);
  if ("error" in p) return fail(p.error);
  const { error } = await supabase.from("test_scenarios").insert({ initiative_id: id, ...p.data, weight: p.data.weight ?? 1 });
  if (error) return fail(error);
  return ok(id, "Criterion added.");
}

export async function updateCriterion(id: string, criterionId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(criterionSchema, formData);
  if ("error" in p) return fail(p.error);
  const { data, error } = await supabase.from("test_scenarios").update({ ...p.data, weight: p.data.weight ?? 1 }).eq("id", criterionId).select("id");
  if (error) return fail(error);
  if (!data.length) return fail("Only the initiative team can change criteria.");
  return ok(id);
}

export async function retireCriterion(id: string, criterionId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(z.object({ reason: need("Give a reason.", 2000) }), formData);
  if ("error" in p) return fail(p.error);
  const { data, error } = await supabase.from("test_scenarios").update({ status: "retired", retired_reason: p.data.reason }).eq("id", criterionId).select("id");
  if (error) return fail(error);
  if (!data.length) return fail("Only the initiative team can retire criteria.");
  return ok(id, "Criterion retired.");
}

// Issues and risks -----------------------------------------------------------------------

export async function raiseIssue(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(
    z.object({
      kind: z.enum(["issue", "risk"]),
      title: need("Give it a title."),
      description: text(),
      category: z.enum(["technical", "integration", "performance", "security", "vendor", "schedule", "resource", "other"]),
      severity: z.enum(["critical", "high", "medium", "low"]),
      likelihood: z.preprocess(blank, z.enum(["high", "medium", "low"]).nullable()),
      impact: text(),
      plan: text(),
      owner_id: z.uuid("Choose the owner."),
      responsible_party: z.enum(["internal", "vendor"]),
      vendor_contact_id: optId,
      milestone_id: optId,
      session_id: optId,
      target_date: optDate,
    }),
    formData,
  );
  if ("error" in p) return fail(p.error);
  const d = p.data;
  if (d.responsible_party === "vendor" && !d.vendor_contact_id) return fail("Choose the vendor contact who answers for it.");
  const { error } = await supabase.from("dev_issues").insert({ initiative_id: id, ...d, likelihood: d.kind === "risk" ? d.likelihood : null });
  if (error) return fail(error);
  return ok(id, d.severity === "critical" ? "Raised. The owners and management have been notified." : "Raised.");
}

export async function setIssueStatus(id: string, issueId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(z.object({ status: need("Choose the status.", 40), resolution_note: text(), root_cause: text() }), formData);
  if ("error" in p) return fail(p.error);
  const closing = p.data.status === "resolved" || p.data.status === "closed";
  if (closing && !p.data.resolution_note) return fail("Write how it was resolved or why it is closed.");
  const { data: current } = await supabase.from("dev_issues").select("resolved_date").eq("id", issueId).maybeSingle();
  const { data, error } = await supabase
    .from("dev_issues")
    .update({
      status: p.data.status,
      ...(p.data.resolution_note ? { resolution_note: p.data.resolution_note } : {}),
      ...(p.data.root_cause ? { root_cause: p.data.root_cause } : {}),
      resolved_date: closing ? (current?.resolved_date ?? todayJakarta()) : null,
    })
    .eq("id", issueId)
    .select("id");
  if (error) return fail(error);
  if (!data.length) return fail("Only the initiative team can change issues.");
  return ok(id, "Status changed.");
}

export async function riskOccurred(id: string, riskId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const { error } = await supabase.rpc("risk_occurred", { p_risk_id: riskId, p_title: String(formData.get("title") ?? "").trim() || undefined });
  if (error) return fail(error);
  return ok(id, "The risk occurred; it is now an open issue.");
}

// Loaned equipment -----------------------------------------------------------------------

export async function addLoan(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(
    z.object({
      description: need("Describe the item."),
      vendor_id: optId,
      serial_number: text(200),
      quantity: z.preprocess(blank, z.coerce.number().positive("Use a quantity above 0.").max(1_000_000).nullable()),
      received_on: z.iso.date("Enter when it arrived."),
      return_due: optDate,
      condition_note: text(),
    }),
    formData,
  );
  if ("error" in p) return fail(p.error);
  const { error } = await supabase.from("loaned_items").insert({ initiative_id: id, ...p.data, quantity: p.data.quantity ?? 1 });
  if (error) return fail(error);
  return ok(id, "Loaned item recorded. The owners get a reminder before it is due back.");
}

export async function returnLoan(id: string, loanId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const supabase = await guard();
  const p = parse(z.object({ returned_on: z.iso.date("Enter the return date."), condition_note: text() }), formData);
  if ("error" in p) return fail(p.error);
  const { data, error } = await supabase.from("loaned_items").update(p.data).eq("id", loanId).select("id");
  if (error) return fail(error);
  if (!data.length) return fail("Only the initiative team can update loaned items.");
  return ok(id, "Marked returned.");
}
