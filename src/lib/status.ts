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

export const TRACKING_TYPES = [
  { value: "bulk", label: "Bulk (counted)" },
  { value: "serial", label: "Serial-numbered" },
  { value: "license", label: "License" },
  { value: "non_stock", label: "Non-stock / service" },
];

export const toOptions = (map: StatusMap) => Object.entries(map).map(([value, s]) => ({ value, label: s.label }));
export const labelOf = (list: { value: string; label: string }[], value: string | null) =>
  list.find((o) => o.value === value)?.label ?? value ?? "—";
