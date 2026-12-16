// Business time zone is Asia/Jakarta (D-44).
const dateTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jakarta",
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatDateTime(value: string | Date | null | undefined): string {
  return value ? dateTime.format(new Date(value)) : "—";
}

const date = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", dateStyle: "medium" });

/** Dates stored as `date` (no time) are shown as written, without time-zone shifting. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? date.format(new Date(`${value}T12:00:00+07:00`)) : date.format(new Date(value));
}

export function formatQuantity(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }).format(Number(value));
}
