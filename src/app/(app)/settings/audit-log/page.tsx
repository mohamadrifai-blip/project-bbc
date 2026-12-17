import Link from "next/link";
import { describeChange } from "@/components/audit-history";
import { Code } from "@/components/code";
import { NativeSelect } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { FilterForm } from "@/components/pending-navigation";

export const metadata = { title: "Audit log" };

const PAGE_SIZE = 50;
const TABLES = ["profiles", "user_roles", "companies", "departments", "categories", "units", "currencies", "document_types", "documents"];

export default async function AuditLogPage({ searchParams }: PageProps<"/settings/audit-log">) {
  await requireRole(["admin", "approver"]);
  const sp = await searchParams;
  const table = typeof sp.table === "string" && TABLES.includes(sp.table) ? sp.table : "";
  const page = Math.max(1, Number(sp.page) || 1);

  const supabase = await createClient();
  let query = supabase
    .from("audit_logs")
    .select("id, occurred_at, action, table_name, record_id, before_data, after_data, changed_columns, actor:profiles!audit_logs_actor_user_id_fkey(full_name)", { count: "exact" })
    .order("id", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (table) query = query.eq("table_name", table);
  const { data: rows, count } = await query;
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const href = (p: number) => `/settings/audit-log?${new URLSearchParams({ ...(table && { table }), page: String(p) })}`;

  return (
    <>
      <PageHeader title="Audit log" description="Every change to audited records. Nobody can edit or delete these entries." />
      <FilterForm className="mb-4 flex items-end gap-2">
        <label className="grid gap-1 text-sm">
          Table
          <NativeSelect
            name="table"
            defaultValue={table}
            placeholder="All tables"
            options={TABLES.map((t) => ({ value: t, label: t }))}
            className="w-56"
          />
        </label>
        <Button type="submit" variant="outline">Filter</Button>
      </FilterForm>
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Who</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Table</TableHead>
              <TableHead>Change</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(rows ?? []).map((r) => (
              <TableRow key={r.id} className="align-top">
                <TableCell className="tabular whitespace-nowrap text-muted-foreground">{formatDateTime(r.occurred_at)}</TableCell>
                <TableCell>{r.actor?.full_name ?? "System"}</TableCell>
                <TableCell><StatusBadge tone={r.action === "insert" ? "info" : r.action === "delete" ? "danger" : "neutral"}>{r.action === "insert" ? "Created" : r.action === "delete" ? "Removed" : "Changed"}</StatusBadge></TableCell>
                <TableCell className="whitespace-nowrap">{r.table_name}<Code className="block text-xs text-muted-foreground">{r.record_id}</Code></TableCell>
                <TableCell className="font-mono text-xs">
                  {r.action === "update"
                    ? describeChange(r.before_data, r.after_data, r.changed_columns).map((l) => <div key={l}>{l}</div>)
                    : <span className="text-muted-foreground">{r.action === "insert" ? "created" : "removed"}</span>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <nav className="mt-4 flex items-center gap-4 text-sm" aria-label="Pages">
        {page > 1 && <Link href={href(page - 1)} className="underline">Newer</Link>}
        <span className="text-muted-foreground">Page {page} of {pages}</span>
        {page < pages && <Link href={href(page + 1)} className="underline">Older</Link>}
      </nav>
    </>
  );
}
