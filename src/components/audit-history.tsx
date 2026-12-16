import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/current-user";
import { hasAnyRole } from "@/lib/auth/permissions";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Json = string | number | boolean | null | { [k: string]: Json | undefined } | Json[];

export function describeChange(before: Json | null, after: Json | null, columns: string[] | null): string[] {
  const b = (before ?? {}) as Record<string, Json>;
  const a = (after ?? {}) as Record<string, Json>;
  return (columns ?? []).map((c) => `${c}: ${JSON.stringify(b[c] ?? null)} → ${JSON.stringify(a[c] ?? null)}`);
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
export async function AuditHistory({ tables, recordId }: { tables: string[]; recordId: string }) {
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

  return (
    <Card className="self-start">
      <CardHeader>
        <CardTitle>History</CardTitle>
      </CardHeader>
      <CardContent>
        {!rows?.length ? (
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
                  <ul className="mt-1 font-mono text-xs text-muted-foreground">
                    {describeChange(r.before_data, r.after_data, r.changed_columns).map((line) => <li key={line}>{line}</li>)}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
