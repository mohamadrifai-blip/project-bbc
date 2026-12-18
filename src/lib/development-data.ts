import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { requireRole, type CurrentUser } from "@/lib/auth/current-user";
import { DEV_ROLES } from "@/lib/auth/permissions";
import { acceptancePending, attentionItems, type AttentionItem, type DevStageRow } from "@/lib/development";
import { addDays, todayJakarta } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export const dev = (id: string) => `/development/initiatives/${id}`;

export const getDevStages = cache(async (): Promise<DevStageRow[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("dev_stages").select("code, name, sort_order, is_active").order("sort_order");
  return data ?? [];
});

const INITIATIVE_SELECT =
  "*, technology_categories(name), departments(name), project_owner:profiles!initiatives_project_owner_id_fkey(id, full_name), " +
  "rnd_owner:profiles!initiatives_rnd_owner_id_fkey(id, full_name), technical_pic:profiles!initiatives_technical_pic_id_fkey(id, full_name), " +
  "initiative_members(user_id, member_role, profiles!initiative_members_user_id_fkey(full_name)), " +
  "initiative_vendors(id, vendor_id, vendor_role, status, withdrawn_reason, vendors(id, name), vendor_contacts(id, name))";

/**
 * One initiative with what every one of its pages needs: the viewer, their part in it, progress and stages.
 * RLS decides whether it is found; an unreadable or restricted one is "not found".
 */
export const getInitiative = cache(async (id: string) => {
  const user = await requireRole(DEV_ROLES);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: i }, { data: progress }, stages, { data: events }] = await Promise.all([
    supabase.from("initiatives").select(INITIATIVE_SELECT).eq("id", id).maybeSingle(),
    supabase.from("initiative_progress").select("*").eq("initiative_id", id).maybeSingle(),
    getDevStages(),
    supabase.from("initiative_events").select("event_type, occurred_at").eq("initiative_id", id)
      .in("event_type", ["acceptance_requested", "acceptance_decided", "reopened"]),
  ]);
  if (!i) notFound();
  const initiative = i as unknown as InitiativeRow;
  const ownerIds = [initiative.project_owner_id, initiative.rnd_owner_id, initiative.technical_pic_id].filter(Boolean);
  const isOwner = ownerIds.includes(user.id);
  const isTeam = isOwner || initiative.initiative_members.some((m) => m.user_id === user.id);
  const open = initiative.status === "active" || initiative.status === "paused";
  return {
    user,
    initiative,
    progress,
    stages,
    isOwner,
    isTeam,
    open,
    isApprover: user.roles.includes("approver"),
    isProcurement: user.roles.includes("procurement"),
    acceptanceRequestedAt: acceptancePending(events ?? []),
  };
});

export type InitiativeData = Awaited<ReturnType<typeof getInitiative>>;

export type InitiativeRow = {
  id: string;
  initiative_number: string;
  title: string;
  description: string | null;
  business_objective: string;
  technology_category_id: string | null;
  development_type: string;
  priority: string;
  status: string;
  stage_code: string;
  is_restricted: boolean;
  start_date: string | null;
  target_completion_date: string | null;
  actual_completion_date: string | null;
  outcome: string | null;
  outcome_notes: string | null;
  project_owner_id: string | null;
  rnd_owner_id: string | null;
  technical_pic_id: string | null;
  department_id: string | null;
  created_at: string;
  technology_categories: { name: string } | null;
  departments: { name: string } | null;
  project_owner: { id: string; full_name: string } | null;
  rnd_owner: { id: string; full_name: string } | null;
  technical_pic: { id: string; full_name: string } | null;
  initiative_members: { user_id: string; member_role: string | null; profiles: { full_name: string } | null }[];
  initiative_vendors: {
    id: string;
    vendor_id: string;
    vendor_role: string;
    status: string;
    withdrawn_reason: string | null;
    vendors: { id: string; name: string } | null;
    vendor_contacts: { id: string; name: string } | null;
  }[];
};

/** The main owner: the technical PIC, else the R&D owner, else the project owner (as in create_initiative). */
export function mainOwner(i: Pick<InitiativeRow, "technical_pic" | "rnd_owner" | "project_owner">) {
  return i.technical_pic ?? i.rnd_owner ?? i.project_owner;
}

/**
 * The "Needs attention" rows for some initiatives (all readable active ones when `ids` is null).
 * Each query runs with the viewer's session, so RLS keeps restricted initiatives out.
 */
export async function loadAttention(supabase: Supabase, ids: string[] | null, opts: { blockedMinDays?: number } = {}): Promise<AttentionItem[]> {
  const today = todayJakarta();
  const scope = <T extends { in: (c: string, v: string[]) => T }>(q: T, column = "initiative_id") => (ids ? q.in(column, ids) : q);
  const [{ data: initiatives }, { data: milestones }, { data: failing }, { data: issues }, { data: tasks }, { data: sessions }, { data: events }] =
    await Promise.all([
      scope(supabase.from("initiatives").select("id, initiative_number, title").eq("status", "active"), "id"),
      scope(supabase.from("milestones").select("id, initiative_id, title, planned_end, owner:profiles!milestones_owner_id_fkey(full_name)")
        .in("status", ["not_started", "in_progress"]).lt("planned_end", today)),
      scope(supabase.from("scenario_latest").select("scenario_id, initiative_id, ref, title, held_at").eq("is_mandatory", true).eq("verdict", "fail")),
      scope(supabase.from("dev_issues").select("id, initiative_id, issue_number, title, created_at, owner:profiles!dev_issues_owner_id_fkey(full_name)")
        .eq("kind", "issue").eq("severity", "critical").not("status", "in", "(resolved,closed)")),
      scope(supabase.from("action_items").select("id, initiative_id, title, updated_at, created_at, status_note, assignee:profiles!action_items_assigned_to_fkey(full_name)")
        .eq("status", "blocked").not("initiative_id", "is", null)),
      scope(supabase.from("dev_sessions").select("id, initiative_id, session_number, session_type, activities!inner(occurred_at)")
        .in("status", ["planned", "held"]).lt("activities.occurred_at", `${addDays(today, -2)}T00:00:00+07:00`)),
      scope(supabase.from("initiative_events").select("initiative_id, event_type, occurred_at")
        .in("event_type", ["acceptance_requested", "acceptance_decided", "reopened"])),
    ]);
  const waiting: { initiative_id: string; requested_at: string }[] = [];
  const byInitiative = Map.groupBy(events ?? [], (e) => e.initiative_id);
  for (const [initiative_id, list] of byInitiative) {
    const at = acceptancePending(list);
    if (at) waiting.push({ initiative_id, requested_at: at });
  }
  return attentionItems({
    today,
    initiatives: initiatives ?? [],
    overdueMilestones: milestones ?? [],
    failingCriteria: (failing ?? []).flatMap((f) => (f.scenario_id && f.initiative_id && f.ref && f.title ? [{ ...f, scenario_id: f.scenario_id, initiative_id: f.initiative_id, ref: f.ref, title: f.title }] : [])),
    criticalIssues: issues ?? [],
    blockedTasks: tasks ?? [],
    sessionsToEvaluate: (sessions ?? []).map((s) => ({ ...s, occurred_at: s.activities.occurred_at })),
    acceptanceWaiting: waiting,
    blockedMinDays: opts.blockedMinDays,
  });
}

export function peopleOptions(rows: { id: string; full_name: string }[] | null) {
  return (rows ?? []).map((p) => ({ value: p.id, label: p.full_name }));
}

export type { CurrentUser };
