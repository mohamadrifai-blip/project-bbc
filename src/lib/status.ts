import type { Tone } from "@/components/status-badge";

type StatusMap = Record<string, { label: string; tone: Tone }>;

export const REQUIREMENT_STATUS: StatusMap = {
  draft: { label: "Draft", tone: "neutral" },
  submitted: { label: "Awaiting acceptance", tone: "info" },
  in_progress: { label: "In progress", tone: "info" },
  completed: { label: "Completed", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "danger" },
};

export const VENDOR_STATUS: StatusMap = {
  active: { label: "Active", tone: "success" },
  inactive: { label: "Inactive", tone: "neutral" },
  blocked: { label: "Blocked", tone: "danger" },
};

export const PROJECT_STATUS: StatusMap = {
  planned: { label: "Planned", tone: "neutral" },
  active: { label: "Active", tone: "info" },
  on_hold: { label: "On hold", tone: "warning" },
  completed: { label: "Completed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
};

export const PRIORITY: StatusMap = {
  low: { label: "Low", tone: "neutral" },
  normal: { label: "Normal", tone: "neutral" },
  high: { label: "High", tone: "warning" },
  urgent: { label: "Urgent", tone: "danger" },
};

export const VENDOR_TYPES = [
  { value: "principal", label: "Principal" },
  { value: "distributor", label: "Distributor" },
  { value: "reseller", label: "Reseller" },
  { value: "service_provider", label: "Service provider" },
  { value: "logistics", label: "Logistics / forwarder" },
];

/** Types of a vendor's other locations; its own address on the vendor record is the headquarters. */
export const LOCATION_TYPES = [
  { value: "branch", label: "Branch" },
  { value: "warehouse", label: "Warehouse" },
  { value: "office", label: "Office" },
  { value: "other", label: "Other" },
];

export const TRACKING_TYPES = [
  { value: "bulk", label: "Bulk (counted)" },
  { value: "serial", label: "Serial-numbered" },
  { value: "license", label: "License" },
  { value: "non_stock", label: "Non-stock / service" },
];

export const toOptions = (map: StatusMap) => Object.entries(map).map(([value, s]) => ({ value, label: s.label }));
export const labelOf = (list: { value: string; label: string }[], value: string | null) =>
  list.find((o) => o.value === value)?.label ?? value ?? "—";

export const RFQ_STATUS: StatusMap = {
  draft: { label: "Draft", tone: "neutral" },
  sent: { label: "Sent", tone: "info" },
  responded: { label: "Responded", tone: "success" },
  declined: { label: "Declined", tone: "warning" },
  no_response: { label: "No response", tone: "warning" },
  cancelled: { label: "Cancelled", tone: "danger" },
};

export const QUOTATION_STATUS: StatusMap = {
  active: { label: "Active", tone: "success" },
  superseded: { label: "Superseded", tone: "neutral" },
  withdrawn: { label: "Withdrawn", tone: "danger" },
};

export const REVIEW_STATUS: StatusMap = {
  pending: { label: "Waiting for review", tone: "info" },
  accepted: { label: "Accepted", tone: "success" },
  accepted_with_changes: { label: "Accepted with changes", tone: "warning" },
  rejected: { label: "Rejected", tone: "danger" },
};

export const ACTION_STATUS: StatusMap = {
  open: { label: "Open", tone: "info" },
  in_progress: { label: "In progress", tone: "info" },
  blocked: { label: "Blocked", tone: "danger" },
  under_review: { label: "Under review", tone: "info" },
  done: { label: "Done", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const DEPARTMENTS = [
  { value: "rnd", label: "R&D" },
  { value: "developer", label: "Developer" },
  { value: "project", label: "Project" },
];

/** A requirement's technical review policy (D-05): the departments that review, or none. */
export function reviewersLabel(policy: readonly string[] | null | undefined): string | null {
  if (!policy) return null;
  if (policy.length === 0) return "No review (Procurement responsible)";
  return DEPARTMENTS.filter((d) => policy.includes(d.value)).map((d) => d.label).join(", ");
}

export const ACTIVITY_TYPES = [
  { value: "meeting", label: "Meeting" },
  { value: "call", label: "Call" },
  { value: "email", label: "Email" },
  { value: "site_visit", label: "Site visit" },
  { value: "vendor_visit", label: "Vendor visit" },
  { value: "note", label: "Note" },
  { value: "other", label: "Other" },
];

/** Activity types that belong to an initiative: logged from its Logs page, never from Activities. */
export const DEV_LOG_TYPES = [
  { value: "progress_update", label: "Progress update" },
  { value: "vendor_discussion", label: "Vendor discussion" },
  { value: "technical_decision", label: "Technical decision" },
];

/** Every activity type, for labels and filters. A session is an activity too. */
export const ALL_ACTIVITY_TYPES = [...ACTIVITY_TYPES, ...DEV_LOG_TYPES, { value: "demo_session", label: "Session" }];

export const INCOTERMS = ["EXW", "FCA", "FOB", "CFR", "CIF", "CPT", "CIP", "DAP", "DPU", "DDP"].map((v) => ({ value: v, label: v }));

export const PR_STATUS: StatusMap = {
  draft: { label: "Draft", tone: "neutral" },
  submitted: { label: "Awaiting signed PO", tone: "info" },
  approved: { label: "Approved · PO issued", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const APPROVAL_DECISION: StatusMap = {
  pending: { label: "Awaiting signature", tone: "info" },
  approved: { label: "Signed", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
  withdrawn: { label: "Recalled", tone: "neutral" },
};

export const PO_STATUS: StatusMap = {
  draft: { label: "Draft", tone: "neutral" },
  issued: { label: "Issued", tone: "info" },
  closed: { label: "Closed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
};

export const PAYMENT_STATE: StatusMap = {
  unpaid: { label: "Unpaid", tone: "warning" },
  partially_paid: { label: "Partially paid", tone: "info" },
  paid: { label: "Paid", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const PAYMENT_STATUS: StatusMap = {
  posted: { label: "Posted", tone: "success" },
  voided: { label: "Voided", tone: "neutral" },
};

export const INVOICE_TYPES = [
  { value: "standard", label: "Standard" },
  { value: "down_payment", label: "Down payment" },
];

export const PAYMENT_METHODS = [
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
  { value: "other", label: "Other" },
];

export const CHARGE_BEARERS = [
  { value: "OUR", label: "OUR (we pay all charges)" },
  { value: "SHA", label: "SHA (shared)" },
  { value: "BEN", label: "BEN (vendor pays)" },
];

export const SHIPMENT_STATUS: StatusMap = {
  planned: { label: "Planned", tone: "neutral" },
  in_transit: { label: "In transit", tone: "info" },
  delivered: { label: "Delivered", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
};

export const TRANSPORT_MODES = [
  { value: "air", label: "Air" },
  { value: "sea", label: "Sea" },
  { value: "courier", label: "Courier" },
  { value: "land", label: "Land" },
];

export const FREIGHT_TERMS = [
  { value: "prepaid", label: "Prepaid" },
  { value: "collect", label: "Collect" },
];

export const RECEIPT_STATUS: StatusMap = {
  pending_inspection: { label: "Awaiting inspection", tone: "warning" },
  posted: { label: "Posted", tone: "success" },
  voided: { label: "Voided", tone: "neutral" },
};

export const RECEIPT_TYPES = [
  { value: "warehouse", label: "Warehouse receipt" },
  { value: "service_acceptance", label: "Service acceptance" },
];

export const RECEIVED_STATE: StatusMap = {
  not_received: { label: "Not received", tone: "neutral" },
  partially_received: { label: "Partially received", tone: "info" },
  received: { label: "Received", tone: "success" },
};

export const CONDITIONS = [
  { value: "good", label: "Good" },
  { value: "damaged", label: "Damaged" },
  { value: "incorrect", label: "Incorrect item" },
  { value: "other", label: "Other" },
];

export const ASSET_STATUS: StatusMap = {
  in_stock: { label: "In stock", tone: "success" },
  allocated: { label: "Allocated", tone: "info" },
  deployed: { label: "Deployed", tone: "neutral" },
  in_repair: { label: "In repair", tone: "warning" },
  retired: { label: "Retired", tone: "neutral" },
};

export const OWNERSHIP = [
  { value: "company", label: "Company" },
  { value: "client_project", label: "Client project" },
];

export const MOVEMENT_TYPES = [
  { value: "receipt", label: "Receipt" },
  { value: "receipt_void", label: "Receipt voided" },
  { value: "issue", label: "Issue to project" },
  { value: "issue_return", label: "Return from project" },
  { value: "transfer_out", label: "Transfer out" },
  { value: "transfer_in", label: "Transfer in" },
  { value: "adjustment_in", label: "Adjustment in" },
  { value: "adjustment_out", label: "Adjustment out" },
  { value: "opening_balance", label: "Opening balance" },
];

export const REASON_CATEGORIES = [
  { value: "count_correction", label: "Count correction" },
  { value: "damage", label: "Damage" },
  { value: "loss", label: "Loss" },
  { value: "other", label: "Other" },
];

export const RESERVATION_STATUS: StatusMap = {
  active: { label: "Active", tone: "info" },
  fulfilled: { label: "Fulfilled", tone: "success" },
  released: { label: "Released", tone: "neutral" },
};

export const LICENSE_TYPES = [
  { value: "subscription", label: "Subscription" },
  { value: "maintenance", label: "Maintenance" },
  { value: "perpetual", label: "Perpetual" },
];

export const LICENSE_STATUS: StatusMap = {
  pending_activation: { label: "Pending activation", tone: "info" },
  active: { label: "Active", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const NDA_DIRECTIONS = [
  { value: "incoming", label: "Incoming (their paper)" },
  { value: "outgoing", label: "Outgoing (our paper)" },
];

export const NDA_TYPES = [
  { value: "mutual", label: "Mutual" },
  { value: "one_way", label: "One-way" },
];

export const NDA_STATUS: StatusMap = {
  draft: { label: "Draft", tone: "neutral" },
  in_review: { label: "In legal review", tone: "info" },
  awaiting_signature: { label: "Awaiting signature", tone: "warning" },
  signed: { label: "Signed", tone: "success" },
  terminated: { label: "Terminated", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

/** license_overview.expiry_state (BR-54, D-25). */
export const EXPIRY_STATE: StatusMap = {
  active: { label: "Current", tone: "success" },
  expiring_90: { label: "Expires ≤ 90 days", tone: "info" },
  expiring_60: { label: "Expires ≤ 60 days", tone: "warning" },
  expiring_30: { label: "Expires ≤ 30 days", tone: "danger" },
  expired: { label: "Expired", tone: "danger" },
  perpetual: { label: "Perpetual", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

/** ndaExpiry() states: the license windows, plus a signed NDA without an end date. */
export const NDA_EXPIRY_STATE: StatusMap = {
  ...EXPIRY_STATE,
  active: { label: "In force", tone: "success" },
  no_expiry: { label: "No end date", tone: "success" },
};

// Technology Development ------------------------------------------------------------------

export const INITIATIVE_STATUS: StatusMap = {
  active: { label: "Active", tone: "info" },
  paused: { label: "Paused", tone: "warning" },
  completed: { label: "Completed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const DEV_TYPES = [
  { value: "internal", label: "Internal development" },
  { value: "vendor_assisted", label: "Vendor-assisted development" },
  { value: "vendor_poc", label: "Vendor POC" },
  { value: "joint", label: "Joint development" },
];

export const OUTCOMES = [
  { value: "adopted", label: "Adopted" },
  { value: "adopted_with_conditions", label: "Adopted with conditions" },
  { value: "not_adopted", label: "Not adopted" },
  { value: "superseded", label: "Superseded" },
];

export const VENDOR_ROLES = [
  { value: "poc_supplier", label: "POC supplier" },
  { value: "developer", label: "Developer" },
  { value: "partner", label: "Partner" },
  { value: "supplier", label: "Supplier" },
];

export const MILESTONE_STATUS: StatusMap = {
  not_started: { label: "Not started", tone: "neutral" },
  in_progress: { label: "In progress", tone: "info" },
  done: { label: "Done", tone: "success" },
  skipped: { label: "Skipped", tone: "neutral" },
};

export const SESSION_TYPES = [
  { value: "product_demo", label: "Product demo" },
  { value: "poc", label: "POC" },
  { value: "technical_test", label: "Technical test" },
  { value: "retest", label: "Retest" },
  { value: "acceptance_test", label: "Acceptance test" },
];

export const SESSION_STATUS: StatusMap = {
  planned: { label: "Planned", tone: "neutral" },
  held: { label: "To evaluate", tone: "warning" },
  evaluated: { label: "Evaluated", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const VERDICT: StatusMap = {
  pass: { label: "Pass", tone: "success" },
  partial: { label: "Partial", tone: "warning" },
  fail: { label: "Fail", tone: "danger" },
  not_tested: { label: "Not tested", tone: "neutral" },
};

export const ISSUE_KINDS = [
  { value: "issue", label: "Issue" },
  { value: "risk", label: "Risk" },
];

export const ISSUE_CATEGORIES = [
  { value: "technical", label: "Technical" },
  { value: "integration", label: "Integration" },
  { value: "performance", label: "Performance" },
  { value: "security", label: "Security" },
  { value: "vendor", label: "Vendor" },
  { value: "schedule", label: "Schedule" },
  { value: "resource", label: "Resource" },
  { value: "other", label: "Other" },
];

/** Issue and risk statuses share one map: the kinds never share a value with a different meaning. */
export const ISSUE_STATUS: StatusMap = {
  open: { label: "Open", tone: "info" },
  in_progress: { label: "In progress", tone: "info" },
  blocked: { label: "Blocked", tone: "danger" },
  mitigating: { label: "Mitigating", tone: "info" },
  occurred: { label: "Occurred", tone: "warning" },
  resolved: { label: "Resolved", tone: "success" },
  closed: { label: "Closed", tone: "success" },
};
export const ISSUE_NEXT: Record<string, string[]> = {
  open: ["in_progress", "blocked", "resolved"],
  in_progress: ["blocked", "resolved"],
  blocked: ["in_progress", "resolved"],
  resolved: ["closed", "in_progress"],
  closed: ["open"],
};
export const RISK_NEXT: Record<string, string[]> = { open: ["mitigating", "closed"], mitigating: ["closed"] };

export const SEVERITY: StatusMap = {
  critical: { label: "Critical", tone: "danger" },
  high: { label: "High", tone: "warning" },
  medium: { label: "Medium", tone: "neutral" },
  low: { label: "Low", tone: "neutral" },
};

export const LIKELIHOOD = [
  { value: "high", label: "Likely" },
  { value: "medium", label: "Possible" },
  { value: "low", label: "Unlikely" },
];

export const RESPONSIBLE_PARTIES = [
  { value: "internal", label: "Internal" },
  { value: "vendor", label: "Vendor" },
];

export const ACCEPTANCE_DECISIONS = [
  { value: "accepted", label: "Accept" },
  { value: "accepted_with_conditions", label: "Accept with conditions" },
  { value: "rejected", label: "Reject" },
];

/** The tone word in front of each "Needs attention" row. */
export const ATTENTION: StatusMap = {
  critical: { label: "Critical", tone: "danger" },
  failing: { label: "Failing", tone: "danger" },
  overdue: { label: "Overdue", tone: "danger" },
  blocked: { label: "Blocked", tone: "danger" },
  decision: { label: "Decision", tone: "warning" },
  evaluate: { label: "Evaluate", tone: "warning" },
};
