/**
 * Where a procurement record is on the purchase line, and what happens next.
 * Pure functions over rows a page has already loaded with the user's own session,
 * so a role that cannot read a child record simply gets a less detailed answer.
 * Rules: docs/design/03_IMPLEMENTATION_GUIDE.md §5 (row ids in comments).
 */
import type { Role } from "@/lib/auth/permissions";

export const STAGES = ["Requirement", "Quotations", "Review", "PR", "Signature", "PO", "Received", "Paid"] as const;

/** active: work sits at `index`; failed: stopped at `index`; complete: every station done; off: not on the line. */
export type StageState = "active" | "failed" | "complete" | "off";
export type Stage = { index: number; state: StageState };
export type Owner = "Procurement" | "Approver" | "Warehouse" | "Shipping" | "Vendor" | "Requester" | "R&D" | "Developer" | "Project";
export type NextStep = { action: string; owner: Owner };
export type Progress = { stage: Stage; next: NextStep | null };

export type PoFacts = {
  status: string;
  lines: { received_state: string; quantity_pending_inspection: number | string | null }[];
  money?: { invoice_count: number | null; not_invoiced: number | string | null; outstanding: number | string | null } | null;
  shipments?: { status: string }[];
};

export type PrFacts = { status: string; po?: PoFacts | null };

export type RequirementFacts = {
  status: string;
  /** Undefined when the viewer cannot read quotations. */
  quotations?: { status: string; reviewPending: boolean }[];
  /** Undefined when the viewer cannot read purchase requests. */
  purchaseRequests?: PrFacts[];
  reviewDepartment?: "rnd" | "developer" | "project" | null;
};

const at = (index: number, state: StageState = "active"): Stage => ({ index, state });
const step = (action: string, owner: Owner): NextStep => ({ action, owner });
const OFF: Progress = { stage: at(-1, "off"), next: null };
const num = (v: number | string | null | undefined) => Number(v ?? 0);

export function stageOfPurchaseOrder(po: PoFacts): Progress {
  if (po.status === "cancelled") return OFF; // P1
  if (po.status === "closed") return { stage: at(7, "complete"), next: null }; // P2
  if (po.status === "draft") return { stage: at(5), next: step("Issue PO", "Procurement") }; // P3

  const lines = po.lines;
  const allReceived = lines.length > 0 && lines.every((l) => l.received_state === "received");
  const m = po.money;
  const settled = !!m && num(m.invoice_count) > 0 && num(m.not_invoiced) === 0 && num(m.outstanding) === 0;
  if (allReceived && settled) return { stage: at(7), next: step("Close PO", "Procurement") }; // P4
  if (allReceived) return { stage: at(6), next: step("Record invoice / payment", "Procurement") }; // P5
  if (lines.some((l) => num(l.quantity_pending_inspection) > 0)) return { stage: at(5), next: step("Inspect received goods", "Warehouse") }; // P5b

  const shipments = (po.shipments ?? []).filter((s) => s.status !== "cancelled");
  if (shipments.some((s) => s.status === "delivered")) return { stage: at(5), next: step("Receive goods", "Warehouse") }; // P6
  if (lines.some((l) => l.received_state !== "not_received")) return { stage: at(5), next: step("Receive remaining", "Warehouse") }; // P7
  if (shipments.some((s) => s.status === "in_transit")) return { stage: at(5), next: step("In transit", "Shipping") }; // P8
  if (shipments.some((s) => s.status === "planned")) return { stage: at(5), next: step("Shipment planned", "Shipping") }; // P9
  return { stage: at(5), next: step("Vendor ships", "Vendor") }; // P10
}

export function stageOfPurchaseRequest(pr: PrFacts): Progress {
  switch (pr.status) {
    case "cancelled":
      return OFF; // R1
    case "approved":
      return pr.po ? stageOfPurchaseOrder(pr.po) : { stage: at(5), next: step("Issue PO", "Procurement") }; // R2, R3
    case "submitted":
      return { stage: at(4), next: step("Sign on paper", "Approver") }; // R4
    case "rejected":
      return { stage: at(4, "failed"), next: step("Revise or cancel", "Procurement") }; // R5
    default:
      return { stage: at(3), next: step("Submit for signature", "Procurement") }; // R6 (draft)
  }
}

/** Lower is further behind; used to pick the PR that holds a requirement back. */
const rank = (p: Progress) => (p.stage.state === "complete" ? 8 : p.stage.index);

export function stageOfRequirement(r: RequirementFacts): Progress {
  switch (r.status) {
    case "cancelled":
      return OFF; // Q1
    case "rejected":
      return { stage: at(0, "failed"), next: null }; // Q2
    case "completed":
      return { stage: at(7, "complete"), next: null }; // Q3
    case "draft":
      return { stage: at(0), next: step("Submit requirement", "Requester") }; // Q4
    case "submitted":
      return { stage: at(0), next: step("Accept requirement", "Procurement") }; // Q5
  }
  // in_progress
  if (r.purchaseRequests === undefined || r.quotations === undefined) {
    return { stage: at(1), next: step("With Procurement", "Procurement") }; // Q10
  }
  const prs = r.purchaseRequests.filter((p) => p.status !== "cancelled").map(stageOfPurchaseRequest);
  if (prs.length) return prs.reduce((a, b) => (rank(b) < rank(a) ? b : a)); // Q6
  const active = r.quotations.filter((q) => q.status === "active");
  if (active.some((q) => q.reviewPending)) {
    return { stage: at(2), next: step("Review quotation", REVIEW_OWNER[r.reviewDepartment ?? "rnd"]) }; // Q7
  }
  if (active.length) return { stage: at(2), next: step("Choose a quotation", "Procurement") }; // Q8
  return { stage: at(1), next: step("Record quotations", "Procurement") }; // Q9
}

const REVIEW_OWNER = { rnd: "R&D", developer: "Developer", project: "Project" } as const satisfies Record<string, Owner>;

const OWNER_ROLE: Partial<Record<Owner, Role>> = {
  Procurement: "procurement",
  Approver: "approver",
  Warehouse: "warehouse",
  Shipping: "shipping",
  "R&D": "rnd",
  Developer: "developer",
  Project: "project",
};

/** True when the next step belongs to one of the viewer's roles. */
export function isMine(owner: Owner, roles: readonly Role[]): boolean {
  const role = OWNER_ROLE[owner];
  return !!role && roles.includes(role);
}

export function stageLabel(stage: Stage): string {
  if (stage.state === "off") return "Cancelled";
  if (stage.state === "complete") return "Completed";
  return STAGES[stage.index];
}
