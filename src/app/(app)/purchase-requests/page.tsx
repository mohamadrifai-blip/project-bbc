import Link from "next/link";
import { Code } from "@/components/code";
import { ilike, ListToolbar, param } from "@/components/list-toolbar";
import { PageHeader } from "@/components/page-header";
import { Status } from "@/components/status";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { COMMERCIAL_READ_ROLES } from "@/lib/auth/permissions";
import { formatDate, formatMoney } from "@/lib/format";
import { PR_STATUS } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Purchase requests · Procurement Hub" };

const STATUS_OPTIONS = Object.entries(PR_STATUS).map(([value, s]) => ({ value, label: s.label }));

export default async function PurchaseRequestsPage({ searchParams }: PageProps<"/purchase-requests">) {
  await requireRole(COMMERCIAL_READ_ROLES);
  const sp = await searchParams;
  const q = param(sp.q);
  const status = param(sp.status);
  const supabase = await createClient();
  let query = supabase
    .from("purchase_requests")
    .select("id, pr_number, status, revision, currency_code, submitted_at, created_at, vendors(name), requirements(requirement_code, title), purchase_orders(po_number)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (q) query = query.ilike("pr_number", ilike(q));
  if (status) query = query.eq("status", status);
  const { data: rows } = await query;
  const { data: totals } = await supabase
    .from("purchase_request_totals")
    .select("purchase_request_id, total")
    .in("purchase_request_id", (rows ?? []).map((r) => r.id));
  const totalOf = new Map((totals ?? []).map((t) => [t.purchase_request_id, t.total]));

  return (
    <>
      <PageHeader
        title="Purchase requests"
        description="Create one from a quotation. After submitting, management signs the PO on paper and Procurement records it here."
      />
      <ListToolbar q={q} placeholder="PR number" filters={[{ name: "status", value: status, options: STATUS_OPTIONS, all: "All statuses" }]} />
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>PR</TableHead>
              <TableHead>Requirement</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Submitted</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!rows?.length && <TableRow><TableCell colSpan={6} className="text-muted-foreground">No purchase requests match.</TableCell></TableRow>}
            {(rows ?? []).map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <Link href={`/purchase-requests/${r.id}`} className="font-medium text-primary hover:underline">{r.pr_number ?? "Draft"}</Link>
                  {r.revision > 1 && <span className="ml-1 text-xs text-muted-foreground">rev. {r.revision}</span>}
                  {r.purchase_orders?.[0] && <span className="block text-xs text-muted-foreground">PO {r.purchase_orders[0].po_number}</span>}
                </TableCell>
                <TableCell className="whitespace-normal"><Code>{r.requirements?.requirement_code}</Code> {r.requirements?.title}</TableCell>
                <TableCell>{r.vendors?.name}</TableCell>
                <TableCell className="tabular text-right">{formatMoney(totalOf.get(r.id), r.currency_code)}</TableCell>
                <TableCell className="tabular">{formatDate(r.submitted_at)}</TableCell>
                <TableCell><Status map={PR_STATUS} value={r.status} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
