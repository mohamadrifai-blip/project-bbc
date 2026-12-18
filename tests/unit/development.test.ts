import { describe, expect, it } from "vitest";
import {
  acceptancePending,
  ageWords,
  attentionItems,
  daysBetween,
  devStage,
  eventSentence,
  readinessChecks,
  sortAttention,
  type AttentionItem,
  type AttentionSources,
} from "@/lib/development";
import { CAN, DEV_ROLES, hasAnyRole, NAV } from "@/lib/auth/permissions";

const stages = ["idea", "evaluation", "acceptance"].map((code, i) => ({ code, name: code, sort_order: i + 1, is_active: true }));

describe("devStage", () => {
  it("places an active initiative at its stage", () => expect(devStage("evaluation", "active", stages)).toEqual({ index: 1, state: "active" }));
  it("marks completed and cancelled", () => {
    expect(devStage("acceptance", "completed", stages)).toEqual({ index: 2, state: "complete" });
    expect(devStage("evaluation", "cancelled", stages)).toEqual({ index: 1, state: "off" });
  });
  it("falls back to the first station for an unknown code", () => expect(devStage("gone", "active", stages).index).toBe(0));
});

describe("dates and ages", () => {
  it("counts calendar days, ignoring the time part", () => {
    expect(daysBetween("2026-12-01", "2026-12-17")).toBe(16);
    expect(daysBetween("2026-12-17T23:00:00+07:00", "2026-12-17")).toBe(0);
  });
  it("words an age", () => {
    expect(ageWords("2026-12-17", "2026-12-17")).toBe("today");
    expect(ageWords("2026-12-16", "2026-12-17")).toBe("1 day");
    expect(ageWords("2026-11-20", "2026-12-17")).toBe("3 weeks");
    expect(ageWords("2026-09-01", "2026-12-17")).toBe("3 months");
  });
});

const empty = (over: Partial<AttentionSources>): AttentionSources => ({
  today: "2026-12-17",
  initiatives: [{ id: "i1", initiative_number: "TD-2026-0001", title: "Edge gateway" }],
  overdueMilestones: [],
  failingCriteria: [],
  criticalIssues: [],
  blockedTasks: [],
  sessionsToEvaluate: [],
  acceptanceWaiting: [],
  ...over,
});

describe("attentionItems", () => {
  it("lists each kind of problem, worst first", () => {
    const items = attentionItems(empty({
      overdueMilestones: [{ id: "m1", initiative_id: "i1", title: "Pilot", planned_end: "2026-12-10" }],
      criticalIssues: [{ id: "x", initiative_id: "i1", issue_number: "ISS-2026-0001", title: "Data loss", created_at: "2026-12-15T02:00:00Z" }],
      sessionsToEvaluate: [{ id: "s1", initiative_id: "i1", session_number: "POC-2026-0001", session_type: "poc", occurred_at: "2026-12-12T03:00:00Z" }],
    }));
    expect(items.map((i) => i.kind)).toEqual(["critical", "overdue", "evaluate"]);
    expect(items[1].problem).toBe("Pilot, 7 days late");
    expect(items[0].initiative?.code).toBe("TD-2026-0001");
    expect(items[2].href).toBe("/development/initiatives/i1/sessions/s1");
  });
  it("skips rows of initiatives the viewer did not load", () => {
    const items = attentionItems(empty({ overdueMilestones: [{ id: "m", initiative_id: "other", title: "Hidden", planned_end: "2026-12-01" }] }));
    expect(items).toEqual([]);
  });
  it("on the overview, counts only tasks blocked for a week", () => {
    const blocked = [
      { id: "t1", initiative_id: "i1", title: "Old", updated_at: "2026-12-01T00:00:00Z", created_at: "2026-11-01T00:00:00Z", status_note: "Waiting on vendor" },
      { id: "t2", initiative_id: "i1", title: "New", updated_at: "2026-12-15T00:00:00Z", created_at: "2026-12-15T00:00:00Z", status_note: null },
    ];
    expect(attentionItems(empty({ blockedTasks: blocked, blockedMinDays: 7 })).map((i) => i.problem)).toEqual(["Old: Waiting on vendor"]);
    expect(attentionItems(empty({ blockedTasks: blocked }))).toHaveLength(2);
  });
  it("sorts the oldest problem first within a kind", () => {
    const a = (since: string): AttentionItem => ({ kind: "overdue", problem: since, href: "#", since });
    expect(sortAttention([a("2026-12-10"), a("2026-12-01")]).map((i) => i.since)).toEqual(["2026-12-01", "2026-12-10"]);
  });
});

describe("eventSentence", () => {
  const e = (event_type: string, from_value: string | null, to_value: string | null, reason: string | null = null) =>
    ({ event_type, from_value, to_value, reason, occurred_at: "2026-12-17T00:00:00Z" });
  const name = (c: string | null) => ({ idea: "Idea", evaluation: "Evaluation" })[c ?? ""] ?? "—";
  it("writes the stage move with its reason", () =>
    expect(eventSentence(e("stage_changed", "idea", "evaluation", "POC agreed"), name)).toBe("Moved from Idea to Evaluation: POC agreed"));
  it("names the milestone it refers to", () =>
    expect(eventSentence(e("milestone_replanned", "2026-12-01", "2026-12-20"), name, "M2 Pilot")).toBe("M2 Pilot re-planned from 2026-12-01 to 2026-12-20"));
  it("words statuses and decisions", () => {
    expect(eventSentence(e("status_changed", "paused", "active"), name)).toBe("Resumed");
    expect(eventSentence(e("acceptance_decided", null, "accepted_with_conditions"), name)).toBe("Acceptance decision: accepted with conditions");
  });
});

describe("acceptancePending", () => {
  it("is the request time until a decision or reopening follows", () => {
    const ev = (event_type: string, occurred_at: string) => ({ event_type, occurred_at });
    expect(acceptancePending([ev("acceptance_requested", "2026-12-01")])).toBe("2026-12-01");
    expect(acceptancePending([ev("acceptance_decided", "2026-12-02"), ev("acceptance_requested", "2026-12-01")])).toBeNull();
    expect(acceptancePending([ev("acceptance_requested", "2026-12-01"), ev("acceptance_decided", "2026-12-02"), ev("acceptance_requested", "2026-12-05")])).toBe("2026-12-05");
  });
});

describe("readinessChecks", () => {
  it("says what is missing for each rule", () => {
    const checks = readinessChecks(
      { milestones_open: ["M1", "M2", "M3", "M4", "M5", "M6"], criteria_not_passed: ["C2"], criteria_defined: true, issues_open: [], ready: false },
      "/b",
    );
    expect(checks.map((c) => c.met)).toEqual([false, true, false, true]);
    expect(checks[0].detail).toBe("6 milestones open: M1, M2, M3, M4 and 2 more");
    expect(checks[2].detail).toBe("1 criterion not passed: C2");
  });
  it("does not count criteria as passed when none are defined", () => {
    const checks = readinessChecks({ milestones_open: [], criteria_not_passed: [], criteria_defined: false, issues_open: [], ready: false }, "/b");
    expect(checks[1].met).toBe(false);
    expect(checks[2].met).toBe(false);
  });
});

describe("Development access", () => {
  it("shows the module to its roles only", () => {
    const group = NAV.find((g) => g.items.some((i) => i.href === "/development"));
    expect(group).toBeDefined();
    expect(hasAnyRole(["shipping"], DEV_ROLES)).toBe(false);
    expect(hasAnyRole(["warehouse"], DEV_ROLES)).toBe(false);
    expect(hasAnyRole(["legal"], DEV_ROLES)).toBe(false);
    expect(hasAnyRole(["rnd"], DEV_ROLES)).toBe(true);
  });
  it("lets project, R&D and developers create initiatives, not procurement", () => {
    expect(hasAnyRole(["developer"], CAN.createInitiatives)).toBe(true);
    expect(hasAnyRole(["procurement"], CAN.createInitiatives)).toBe(false);
  });
});
