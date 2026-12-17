import { Section } from "@/components/section";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/current-user";
import { hasAnyRole } from "@/lib/auth/permissions";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Json = string | number | boolean | null | { [k: string]: Json | undefined } | Json[];

export function describeChange(before: Json | null, after: Json | null, columns: string[] | null): string[] {
  const b = (before ?? {}) as Record<string, Json>;
  const a = (after ?? {}) as Record<string, Json>;
  return (columns ?? []).map((c) => `${columnLabel(c)}: ${showValue(b[c])} → ${showValue(a[c])}`);
}

/** "selection_rationale" → "Selection rationale". */
function columnLabel(column: string) {
  const words = column.replace(/_id$/, "").replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Readable value: empty as a dash, text in quotes (shortened), everything else as written. */
function showValue(v: Json | undefined) {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "string") return `“${v.length > 80 ? `${v.slice(0, 79)}…` : v}”`;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return JSON.stringify(v);
}

const PART: Record<string, string> = {
  vendor_contacts: "a contact",
  vendor_bank_accounts: "a bank account",
  vendor_categories: "a category",
  project_members: "a team member",
  requirement_items: "an item",
  license_renewals: "a renewal",
  license_credentials: "a credential",
};

/** Change history of one record. RLS shows it only to Admin and Approver. */
export async function AuditHistory({ tables, recordId, variant = "section" }: { tables: string[]; recordId: string; variant?: "card" | "section" }) {
  const user = await requireUser();
  if (!hasAnyRole(user.roles, ["admin", "approver"])) return null;
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("audit_logs")
    .select("id, occurred_at, action, table_name, before_data, after_data, changed_columns, actor:profiles!audit_logs_actor_user_id_fkey(full_name)")
    .in("table_name", tables)
    .eq("record_id", recordId)
    .order("occurred_at", { ascending: false })
    .limit(50);

  const body = !rows?.length ? (
    <p className="text-sm text-muted-foreground">No changes recorded.</p>
  ) : (
    <ol className="grid gap-3 text-sm">
      {rows.map((r) => (
        <li key={r.id} className="border-l-2 pl-3">
          <p>
            <span className="font-medium">{r.actor?.full_name ?? "System"}</span>{" "}
            {r.action === "insert" ? "created" : r.action === "delete" ? "removed" : r.action === "reveal" ? "revealed" : "changed"}{" "}
            {r.table_name === "user_roles" ? `role ${((r.after_data ?? r.before_data) as { role_code?: string })?.role_code}` : (PART[r.table_name] ?? "the record")}
            <span className="text-muted-foreground"> · {formatDateTime(r.occurred_at)}</span>
          </p>
          {r.action === "update" && (
            <ul className="mt-1 grid gap-0.5 text-xs text-muted-foreground">
              {describeChange(r.before_data, r.after_data, r.changed_columns).map((line) => <li key={line}>{line}</li>)}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );

  if (variant === "section") return <Section title="History">{body}</Section>;
  return (
    <Card className="self-start">
      <CardHeader>
        <CardTitle>History</CardTitle>
      </CardHeader>
      <CardContent>{body}</CardContent>
    </Card>
  );
}
