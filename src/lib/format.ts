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

/** Money in its own currency, never converted (D-44). */
export function formatMoney(value: number | string | null | undefined, currency?: string | null): string {
  if (value === null || value === undefined) return "—";
  const n = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value));
  return currency ? `${currency} ${n}` : n;
}

/** Today's date in Asia/Jakarta, as YYYY-MM-DD. */
export function todayJakarta(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}

/** A timestamp as a `datetime-local` value on the Asia/Jakarta clock ("YYYY-MM-DDTHH:mm"). */
export function toJakartaInput(value: string | Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(value));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** A YYYY-MM-DD date moved by whole days (calendar arithmetic, no time zone). */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole days since a date or timestamp, on the Jakarta calendar: "0 d", "26 d". */
export function formatAge(since: string | null | undefined, today: string = todayJakarta()): string {
  if (!since) return "—";
  const start = /^\d{4}-\d{2}-\d{2}$/.test(since) ? since : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(since));
  const days = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000);
  return `${Math.max(0, days)} d`;
}

/** "16·12·26" for a decision stamp. */
export function formatStampDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(value));
  const [y, m, day] = d.split("-");
  return `${day}·${m}·${y.slice(2)}`;
}
