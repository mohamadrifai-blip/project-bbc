import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import Link from "next/link";
import { Code } from "@/components/code";
import { EmptyState } from "@/components/empty-state";
import { ilike, ListToolbar, param, type Chip } from "@/components/list-toolbar";
import { NextStep } from "@/components/next-step";
import { PageHeader } from "@/components/page-header";
import { PAGE_SIZE, Pagination, pageParam } from "@/components/pagination";
import { StageLine } from "@/components/stage-line";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { COMMERCIAL_READ_ROLES, type Role } from "@/lib/auth/permissions";
import { formatAge, formatMoney } from "@/lib/format";
import { isMine, stageOfPurchaseRequest } from "@/lib/stage";
import { loadPoFacts } from "@/lib/stage-data";
import { PR_STATUS } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Purchase requests" };

/** Statuses whose next step belongs to a role (lib/stage.ts R4–R6). */
const NEEDS: Partial<Record<Role, string[]>> = { procurement: ["draft", "rejected"], approver: ["submitted"] };

const SORTS = {
  created: { column: "created_at", label: "Created" },
  pr: { column: "pr_number", label: "PR" },
} as const;
type SortKey = keyof typeof SORTS;

export default async function PurchaseRequestsPage({ searchParams }: PageProps<"/purchase-requests">) {
  const user = await requireRole(COMMERCIAL_READ_ROLES);
  const sp = await searchParams;
  const q = param(sp.q);
  const status = param(sp.status);
  const sortKey: SortKey = (param(sp.sort) in SORTS ? param(sp.sort) : "created") as SortKey;
  const ascending = param(sp.dir) === "asc";
  const page = pageParam(sp.page);
  const needs = [...new Set(user.roles.flatMap((r) => NEEDS[r] ?? []))];
  const supabase = await createClient();

  // Chip counts: one light query over id and status (the table is small; RLS applies).
  const { data: all } = await supabase.from("purchase_requests").select("status");
  const countOf = (s: string[]) => (all ?? []).filter((r) => s.includes(r.status)).length;
  const href = (s: string) => (s ? `/purchase-requests?status=${s}` : "/purchase-requests");
  const chips: Chip[] = [
    { label: "All", href: href(""), count: all?.length ?? 0, active: !status },
    ...(needs.length ? [{ label: "Needs you", href: href("needs"), count: countOf(needs), active: status === "needs" }] : []),
    ...Object.entries(PR_STATUS).map(([value, s]) => ({ label: s.label, href: href(value), count: countOf([value]), active: status === value })),
  ];

  // Search covers what the table shows: PR number, requirement code and title, vendor (audit #11).
  let matchIds: { requirements: string[]; vendors: string[] } | null = null;
  if (q) {
    const [{ data: reqs }, { data: vendors }] = await Promise.all([
      supabase.from("requirements").select("id").or(`requirement_code.ilike.${ilike(q)},title.ilike.${ilike(q)}`).limit(200),
      supabase.from("vendors").select("id").ilike("name", ilike(q)).limit(200),
    ]);
    matchIds = { requirements: (reqs ?? []).map((r) => r.id), vendors: (vendors ?? []).map((v) => v.id) };
  }

  let query = supabase
    .from("purchase_requests")
    .select(
      "id, pr_number, status, revision, currency_code, submitted_at, created_at, vendors(name), requirements(requirement_code, title), purchase_orders(id, po_number, status)",
      { count: "exact" },
    )
    .order(SORTS[sortKey].column, { ascending, nullsFirst: false })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (status === "needs") query = query.in("status", needs.length ? needs : ["__none__"]);
  else if (status) query = query.eq("status", status);
  if (matchIds) {
    const parts = [`pr_number.ilike.${ilike(q)}`];
    if (matchIds.requirements.length) parts.push(`requirement_id.in.(${matchIds.requirements.join(",")})`);
    if (matchIds.vendors.length) parts.push(`vendor_id.in.(${matchIds.vendors.join(",")})`);
    query = query.or(parts.join(","));
  }
  const { data: rows, count } = await query;

  const ids = (rows ?? []).map((r) => r.id);
  const pos = (rows ?? []).flatMap((r) => r.purchase_orders ?? []);
  const [{ data: totals }, poFacts] = await Promise.all([
    supabase.from("purchase_request_totals").select("purchase_request_id, total").in("purchase_request_id", ids),
    loadPoFacts(supabase, pos),
  ]);
  const totalOf = new Map((totals ?? []).map((t) => [t.purchase_request_id, t.total]));

  const keep: Record<string, string> = {};
  if (status) keep.status = status;
  const pageParams: Record<string, string> = { ...keep, ...(q ? { q } : {}), ...(sortKey !== "created" ? { sort: sortKey } : {}), ...(ascending ? { dir: "asc" } : {}) };

  return (
    <>
      <PageHeader
        title="Purchase requests"
        description={
          <>
            Raised from a chosen quotation on its <Link href="/requirements" className="text-primary hover:underline">requirement</Link>. Management signs the PO on paper; Procurement records it here.
          </>
        }
      />
      <ListToolbar q={q} placeholder="PR, requirement or vendor" chips={chips} keep={keep} />

      {!rows?.length ? (
        <EmptyState action={q || status ? <Link href="/purchase-requests" className="font-medium text-primary hover:underline">Show all</Link> : undefined}>
          {q || status ? "No purchase requests match." : "No purchase requests yet. Create one from a quotation."}
        </EmptyState>
      ) : (
        <div className="rounded-lg border">
          {/* Phones: one block per request. */}
          <ul className="divide-y sm:hidden">
            {rows.map((r) => {
              const progress = stageOfPurchaseRequest({ status: r.status, po: r.purchase_orders?.[0] ? poFacts.get(r.purchase_orders[0].id) : null });
              return (
                <li key={r.id} className="grid gap-1.5 px-3 py-3 text-sm">
                  <div className="flex items-baseline justify-between gap-2">
                    <Link href={`/purchase-requests/${r.id}`} className="font-medium text-primary hover:underline"><Code>{r.pr_number ?? "Draft"}</Code></Link>
                    <span className="tabular">{formatMoney(totalOf.get(r.id))} <span className="text-muted-foreground">{r.currency_code}</span></span>
                  </div>
                  <p>{r.requirements?.title} <span className="text-muted-foreground">· {r.vendors?.name}</span></p>
                  <StageLine stage={progress.stage} next={progress.next} />
                  <NextStep step={progress.next} mine={!!progress.next && isMine(progress.next.owner, user.roles)} />
                </li>
              );
            })}
          </ul>
          <div className="hidden overflow-x-auto sm:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <SortHead label="PR" sortKey="pr" current={sortKey} ascending={ascending} params={pageParams} />
                  <TableHead>For</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Where it is</TableHead>
                  <TableHead>Next</TableHead>
                  <TableHead className="text-right">Age</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => {
                  const po = r.purchase_orders?.[0];
                  const progress = stageOfPurchaseRequest({ status: r.status, po: po ? poFacts.get(po.id) : null });
                  const mine = !!progress.next && isMine(progress.next.owner, user.roles);
                  return (
                    <TableRow key={r.id} className={mine ? "bg-row-selected/60" : undefined}>
                      <TableCell>
                        <Link href={`/purchase-requests/${r.id}`} className="font-medium text-primary hover:underline"><Code>{r.pr_number ?? "Draft"}</Code></Link>
                        {r.revision > 1 && <span className="ml-1 text-xs text-muted-foreground">r{r.revision}</span>}
                        {po && <span className="block text-xs text-muted-foreground">PO <Code className="text-xs">{po.po_number}</Code></span>}
                      </TableCell>
                      <TableCell className="max-w-72 whitespace-normal">
                        {r.requirements?.title}
                        <span className="block text-xs text-muted-foreground"><Code className="text-xs">{r.requirements?.requirement_code}</Code></span>
                      </TableCell>
                      <TableCell>{r.vendors?.name}</TableCell>
                      <TableCell className="tabular text-right">{formatMoney(totalOf.get(r.id))} <span className="text-muted-foreground">{r.currency_code}</span></TableCell>
                      <TableCell><StageLine stage={progress.stage} next={progress.next} /></TableCell>
                      <TableCell><NextStep step={progress.next} mine={mine} /></TableCell>
                      <TableCell className="tabular text-right text-muted-foreground">
                        {/* Time at the current PR step; once a PO exists the PO pages track it. */}
                        {r.status === "draft" ? formatAge(r.created_at) : ["submitted", "rejected"].includes(r.status) ? formatAge(r.submitted_at) : "—"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <Pagination page={page} total={count ?? 0} path="/purchase-requests" searchParams={pageParams} />
        </div>
      )}
    </>
  );
}

/** A header that sorts by URL parameter; announces its state with aria-sort. */
function SortHead({
  label,
  sortKey,
  current,
  ascending,
  params,
  className,
}: {
  label: string;
  sortKey: SortKey;
  current: SortKey;
  ascending: boolean;
  params: Record<string, string>;
  className?: string;
}) {
  const active = current === sortKey;
  const sp = new URLSearchParams({ ...params, sort: sortKey });
  sp.delete("page");
  if (active && !ascending) sp.set("dir", "asc");
  else sp.delete("dir");
  return (
    <TableHead aria-sort={active ? (ascending ? "ascending" : "descending") : "none"} className={className}>
      <Link href={`/purchase-requests?${sp}`} className="inline-flex items-center gap-1 hover:text-foreground">
        {label}
        {active ? (
          ascending ? <ArrowUp className="size-3.5 text-foreground" /> : <ArrowDown className="size-3.5 text-foreground" />
        ) : (
          <ChevronsUpDown className="size-3.5 opacity-50" />
        )}
      </Link>
    </TableHead>
  );
}
