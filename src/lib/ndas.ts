/**
 * Whether a signed NDA is still in force, on the Asia/Jakarta calendar. Only a signed NDA has an expiry state:
 * drafts are not in force yet, and terminated or cancelled ones no longer are.
 * States share the license windows (90, 60, 30 days) so the same chips read the same everywhere.
 */
export function ndaExpiry(n: { status: string; expiry_date: string | null }, today: string): { state: string | null; days: number | null } {
  if (n.status !== "signed") return { state: null, days: null };
  if (!n.expiry_date) return { state: "no_expiry", days: null };
  const days = Math.round((Date.parse(`${n.expiry_date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  const state = days < 0 ? "expired" : days <= 30 ? "expiring_30" : days <= 60 ? "expiring_60" : days <= 90 ? "expiring_90" : "active";
  return { state, days };
}

export const NDA_OPEN_STATUSES = ["draft", "in_review", "awaiting_signature"] as const;

export type NdaInput = {
  status: string;
  signed_date: string | null;
  effective_date: string | null;
  expiry_date: string | null;
  termination_date: string | null;
};

/** The register's date rules in words (the database enforces the same with check constraints). */
export function ndaDateProblem(d: NdaInput): string | null {
  if ((d.status === "signed" || d.status === "terminated") && (!d.signed_date || !d.effective_date)) {
    return "A signed NDA needs its signing date and effective date.";
  }
  if (d.status === "terminated" && !d.termination_date) return "Enter the termination date.";
  if (d.expiry_date && d.effective_date && d.expiry_date <= d.effective_date) return "The expiry date must be after the effective date.";
  if (d.termination_date && d.effective_date && d.termination_date < d.effective_date) return "The termination date cannot be before the effective date.";
  return null;
}
