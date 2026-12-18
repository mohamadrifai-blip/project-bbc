/**
 * Technology Development: pure rules over rows a page has already loaded with the viewer's own session
 * (RLS applies), so a viewer who cannot read a record simply gets a shorter answer.
 * Rules: docs/technology-development/02_SYSTEM_DESIGN.md §4–5 and 03_UI_UX_SPECIFICATION.md §3.
 */
import type { Stage } from "@/lib/stage";
import { ATTENTION, labelOf, SESSION_TYPES } from "@/lib/status";

export type DevStageRow = { code: string; name: string; sort_order: number; is_active: boolean };

/** Where an initiative is on its stage line. A cancelled one is "off" at the stage it stopped at. */
export function devStage(stageCode: string, status: string, stages: DevStageRow[]): Stage {
  const index = Math.max(0, stages.findIndex((s) => s.code === stageCode));
  if (status === "cancelled") return { index, state: "off" };
  if (status === "completed") return { index, state: "complete" };
  return { index, state: "active" };
}

/** Whole days from `from` to `to` (YYYY-MM-DD), on the calendar. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to.slice(0, 10)}T00:00:00Z`) - Date.parse(`${from.slice(0, 10)}T00:00:00Z`)) / 86_400_000);
}

export function plural(n: number, word: string, many = `${word}s`) {
  return `${n} ${n === 1 ? word : many}`;
}

export type AttentionKind = keyof typeof ATTENTION;
export type AttentionItem = {
  kind: AttentionKind;
  problem: string;
  href: string;
  /** YYYY-MM-DD the problem started; the age is counted from it. */
  since: string;
  owner?: string | null;
  action?: string;
  initiative?: { id: string; code: string; title: string };
};

const SEVERITY_ORDER: AttentionKind[] = ["critical", "failing", "overdue", "blocked", "decision", "evaluate"];

/** Severity first, then the oldest problem first. */
export function sortAttention(items: AttentionItem[]): AttentionItem[] {
  return [...items].sort((a, b) => SEVERITY_ORDER.indexOf(a.kind) - SEVERITY_ORDER.indexOf(b.kind) || a.since.localeCompare(b.since));
}

type InitiativeRef = { id: string; initiative_number: string; title: string };
export type AttentionSources = {
  today: string;
  initiatives: InitiativeRef[];
  overdueMilestones: { id: string; initiative_id: string; title: string; planned_end: string | null; owner?: { full_name: string } | null }[];
  failingCriteria: { scenario_id: string; initiative_id: string; ref: string; title: string; held_at: string | null }[];
  criticalIssues: { id: string; initiative_id: string; issue_number: string; title: string; created_at: string; owner?: { full_name: string } | null }[];
  blockedTasks: { id: string; initiative_id: string | null; title: string; updated_at: string | null; created_at: string; status_note: string | null; assignee?: { full_name: string } | null }[];
  sessionsToEvaluate: { id: string; initiative_id: string; session_number: string; session_type: string; occurred_at: string }[];
  acceptanceWaiting: { initiative_id: string; requested_at: string }[];
  /** Only blocked tasks older than this many days count (the overview uses 7; an initiative shows all). */
  blockedMinDays?: number;
};

/** The "Needs attention" rows (03_UI_UX_SPECIFICATION.md §3.1 item 5). */
export function attentionItems(s: AttentionSources): AttentionItem[] {
  const byId = new Map(s.initiatives.map((i) => [i.id, i]));
  const ref = (id: string | null) => {
    const i = id ? byId.get(id) : undefined;
    return i ? { id: i.id, code: i.initiative_number, title: i.title } : undefined;
  };
  const base = (id: string) => `/development/initiatives/${id}`;
  const items: AttentionItem[] = [];
  for (const m of s.overdueMilestones) {
    if (!m.planned_end || !byId.has(m.initiative_id)) continue;
    const late = daysBetween(m.planned_end, s.today);
    items.push({ kind: "overdue", problem: `${m.title}, ${plural(late, "day")} late`, href: `${base(m.initiative_id)}/timeline`, since: m.planned_end,
      owner: m.owner?.full_name, action: "Open timeline", initiative: ref(m.initiative_id) });
  }
  for (const c of s.failingCriteria) {
    if (!byId.has(c.initiative_id)) continue;
    items.push({ kind: "failing", problem: `${c.ref} ${c.title} failed its last test`, href: `${base(c.initiative_id)}/criteria`,
      since: (c.held_at ?? s.today).slice(0, 10), action: "Open criteria", initiative: ref(c.initiative_id) });
  }
  for (const i of s.criticalIssues) {
    if (!byId.has(i.initiative_id)) continue;
    items.push({ kind: "critical", problem: `${i.issue_number} ${i.title}`, href: `${base(i.initiative_id)}/issues`, since: i.created_at.slice(0, 10),
      owner: i.owner?.full_name, action: "Open issue", initiative: ref(i.initiative_id) });
  }
  for (const t of s.blockedTasks) {
    if (!t.initiative_id || !byId.has(t.initiative_id)) continue;
    const since = (t.updated_at ?? t.created_at).slice(0, 10);
    if (s.blockedMinDays && daysBetween(since, s.today) < s.blockedMinDays) continue;
    items.push({ kind: "blocked", problem: t.status_note ? `${t.title}: ${t.status_note}` : t.title, href: `${base(t.initiative_id)}/tasks`, since,
      owner: t.assignee?.full_name, action: "Open tasks", initiative: ref(t.initiative_id) });
  }
  for (const x of s.sessionsToEvaluate) {
    if (!byId.has(x.initiative_id)) continue;
    items.push({ kind: "evaluate", problem: `${x.session_number} ${labelOf(SESSION_TYPES, x.session_type)} held, not evaluated`,
      href: `${base(x.initiative_id)}/sessions/${x.id}`, since: x.occurred_at.slice(0, 10), action: "Evaluate", initiative: ref(x.initiative_id) });
  }
  for (const a of s.acceptanceWaiting) {
    if (!byId.has(a.initiative_id)) continue;
    items.push({ kind: "decision", problem: "Acceptance requested, no decision yet", href: base(a.initiative_id), since: a.requested_at.slice(0, 10),
      owner: "Management", action: "Open initiative", initiative: ref(a.initiative_id) });
  }
  return sortAttention(items);
}

/** "5 days", "3 weeks", for the age column. */
export function ageWords(since: string, today: string): string {
  const d = Math.max(0, daysBetween(since, today));
  if (d < 14) return d === 0 ? "today" : plural(d, "day");
  if (d < 60) return plural(Math.floor(d / 7), "week");
  return plural(Math.floor(d / 30), "month");
}

export type DevEvent = {
  event_type: string;
  from_value: string | null;
  to_value: string | null;
  reason: string | null;
  occurred_at: string;
};

/** One past-tense sentence per history entry (03_COMPONENT_SPECIFICATION.md §5.4). */
export function eventSentence(e: DevEvent, stageName: (code: string | null) => string, refName?: string): string {
  const why = e.reason ? `: ${e.reason}` : "";
  switch (e.event_type) {
    case "created":
      return "Initiative created";
    case "status_changed":
      return `${statusWord(e.to_value)}${why}`;
    case "stage_changed":
      return `Moved from ${stageName(e.from_value)} to ${stageName(e.to_value)}${why}`;
    case "milestone_replanned":
      return `${refName ?? "Milestone"} re-planned from ${e.from_value} to ${e.to_value}${why}`;
    case "milestone_completed":
      return `${refName ?? "Milestone"} done`;
    case "session_evaluated":
      return `${refName ?? "Session"} evaluated: ${e.to_value ?? "no results"}`;
    case "result_amended":
      return `${refName ? `${refName} result` : "Result"} amended from ${word(e.from_value)} to ${word(e.to_value)}${why}`;
    case "acceptance_requested":
      return `Acceptance requested${why}`;
    case "acceptance_decided":
      return `Acceptance decision: ${word(e.to_value)}${why}`;
    case "handed_over":
      return `Handed over to ${word(e.to_value)}${why}`;
    case "reopened":
      return `Reopened${why}`;
    default:
      return word(e.event_type);
  }
}

const word = (v: string | null) => (v ?? "—").replaceAll("_", " ");
function statusWord(to: string | null) {
  return { paused: "Paused", active: "Resumed", completed: "Completed", cancelled: "Cancelled" }[to ?? ""] ?? word(to);
}

/** Whether acceptance was requested after the latest decision. */
export function acceptancePending(events: { event_type: string; occurred_at: string }[]): string | null {
  let requested: string | null = null;
  for (const e of [...events].sort((a, b) => a.occurred_at.localeCompare(b.occurred_at))) {
    if (e.event_type === "acceptance_requested") requested = e.occurred_at;
    if (e.event_type === "acceptance_decided" || e.event_type === "reopened") requested = null;
  }
  return requested;
}

export type Readiness = {
  milestones_open: string[];
  criteria_not_passed: string[];
  criteria_defined: boolean;
  issues_open: string[];
  ready: boolean;
};

/** The four readiness rules in words (02_SYSTEM_DESIGN.md §4), each with what is still missing. */
export function readinessChecks(r: Readiness, base: string) {
  const list = (xs: string[]) => (xs.length > 4 ? `${xs.slice(0, 4).join(", ")} and ${xs.length - 4} more` : xs.join(", "));
  return [
    { label: "Milestones before acceptance are done or skipped", met: r.milestones_open.length === 0,
      detail: r.milestones_open.length ? `${plural(r.milestones_open.length, "milestone")} open: ${list(r.milestones_open)}` : undefined, href: `${base}/timeline` },
    { label: "Required criteria are defined", met: r.criteria_defined, detail: r.criteria_defined ? undefined : "No required criteria yet", href: `${base}/criteria` },
    { label: "Every required criterion passed its latest test", met: r.criteria_defined && r.criteria_not_passed.length === 0,
      detail: r.criteria_not_passed.length ? `${plural(r.criteria_not_passed.length, "criterion", "criteria")} not passed: ${list(r.criteria_not_passed)}` : undefined,
      href: `${base}/criteria` },
    { label: "No open critical or high issues", met: r.issues_open.length === 0,
      detail: r.issues_open.length ? `${plural(r.issues_open.length, "issue")} open: ${list(r.issues_open)}` : undefined, href: `${base}/issues` },
  ];
}
