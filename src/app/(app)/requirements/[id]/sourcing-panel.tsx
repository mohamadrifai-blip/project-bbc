import { ACTION_ICONS } from "@/components/icons";
import { ChevronRight } from "lucide-react";
import { EmptyRow } from "@/components/empty-state";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Code } from "@/components/code";
import { Field, SelectField } from "@/components/form-fields";
import { Status } from "@/components/status";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/section";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatMoney } from "@/lib/format";
import { PR_STATUS, QUOTATION_STATUS, RFQ_STATUS } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { addRfq, deleteDraftRfq, sendRfq, setRfqOutcome } from "../sourcing-actions";

/** RFQs and quotations of one requirement. Commercial roles only (matrix rows 8–9). */
export async function SourcingPanel({ requirementId, canSource }: { requirementId: string; canSource: boolean }) {
  const supabase = await createClient();
  const [{ data: rfqs }, { data: quotations }, { data: vendors }, { data: prs }] = await Promise.all([
    supabase.from("rfqs").select("id, rfq_number, status, sent_at, response_due_at, vendor_id, vendors(name)").eq("requirement_id", requirementId).order("created_at"),
    supabase
      .from("quotations")
      .select("id, revision_number, status, quotation_date, valid_until, currency_code, lead_time_days, vendors(name)")
      .eq("requirement_id", requirementId)
      .order("created_at"),
    canSource ? supabase.from("vendors").select("id, name, vendor_code").eq("status", "active").order("name") : Promise.resolve({ data: [] }),
    supabase
      .from("purchase_requests")
      .select("id, pr_number, status, revision, currency_code, vendors(name), purchase_orders(id, po_number)")
      .eq("requirement_id", requirementId)
      .order("created_at"),
  ]);
  const { data: prTotals } = await supabase
    .from("purchase_request_totals")
    .select("purchase_request_id, total")
    .in("purchase_request_id", (prs ?? []).map((p) => p.id));
  const prTotalOf = new Map((prTotals ?? []).map((t) => [t.purchase_request_id, t.total]));
  const { data: totals } = await supabase
    .from("quotation_totals")
    .select("quotation_id, total, is_expired, total_mismatch")
    .in("quotation_id", (quotations ?? []).map((q) => q.id));
  const totalOf = new Map((totals ?? []).map((t) => [t.quotation_id, t]));
  const active = (quotations ?? []).filter((q) => q.status === "active");
  const older = (quotations ?? []).filter((q) => q.status !== "active");

  return (
    <Section
      title="Quotations"
      count={(quotations ?? []).length}
      aside={
        <div className="flex gap-2">
          {active.length > 0 && <Button asChild variant="outline" size="sm"><Link href={`/requirements/${requirementId}/compare`}><ACTION_ICONS.compare />Compare</Link></Button>}
          {canSource && <Button asChild size="sm"><Link href={`/requirements/${requirementId}/quotations/new`}><ACTION_ICONS.create />Record quotation</Link></Button>}
        </div>
      }
    >
      <div className="grid gap-8">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Vendor</TableHead>
                <TableHead>Rev.</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Valid until</TableHead>
                <TableHead className="text-right">Lead time</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(quotations ?? []).length === 0 && (
                <EmptyRow colSpan={7}>No quotations yet. A single quotation is allowed; an RFQ is optional.</EmptyRow>
              )}
              {[...active, ...older].map((q) => {
                const t = totalOf.get(q.id);
                return (
                  <TableRow key={q.id} className={q.status === "active" ? undefined : "text-muted-foreground"}>
                    <TableCell><Link href={`/quotations/${q.id}`} className="font-medium text-primary hover:underline">{q.vendors?.name}</Link></TableCell>
                    <TableCell className="tabular">{q.revision_number}</TableCell>
                    <TableCell className="tabular">{formatDate(q.quotation_date)}</TableCell>
                    <TableCell className="tabular">
                      {formatDate(q.valid_until)} {t?.is_expired && q.status === "active" && <StatusBadge tone="warning">Expired</StatusBadge>}
                    </TableCell>
                    <TableCell className="tabular text-right">{q.lead_time_days === null ? "—" : `${q.lead_time_days} d`}</TableCell>
                    <TableCell className="tabular text-right">
                      {formatMoney(t?.total, q.currency_code)}
                      {t?.total_mismatch && <span className="block text-xs text-tone-warning-fg">Differs from printed total</span>}
                    </TableCell>
                    <TableCell><Status map={QUOTATION_STATUS} value={q.status} /></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        {(prs ?? []).length > 0 && (
          <section className="grid gap-3">
            <h3 className="text-xs font-medium text-muted-foreground">Purchase requests</h3>
            <ul className="divide-y border-y text-sm">
              {(prs ?? []).map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <Link href={`/purchase-requests/${p.id}`} className="font-medium text-primary hover:underline"><Code>{p.pr_number ?? "Draft"}</Code></Link>{" "}
                    <span className="text-muted-foreground">{p.vendors?.name} · rev. {p.revision}</span>
                    {p.purchase_orders?.[0] && (
                      <span className="block text-xs text-muted-foreground">
                        PO <Link href={`/purchase-orders/${p.purchase_orders[0].id}`} className="hover:underline"><Code>{p.purchase_orders[0].po_number}</Code></Link>
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="tabular">{formatMoney(prTotalOf.get(p.id), p.currency_code)}</span>
                    <Status map={PR_STATUS} value={p.status} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="grid gap-3">
          <h3 className="text-xs font-medium text-muted-foreground">Requests for quotation</h3>
          {(rfqs ?? []).length === 0 && <p className="text-sm text-muted-foreground">None. RFQs are optional; use them to track who was asked.</p>}
          <ul className="divide-y border-y text-sm empty:hidden">
            {(rfqs ?? []).map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-medium">{r.vendors?.name}</span>{" "}
                  {r.rfq_number && <Code>{r.rfq_number}</Code>}
                  <span className="block text-xs text-muted-foreground">
                    {r.sent_at ? `Sent ${formatDate(r.sent_at)}` : "Not sent"}{r.response_due_at && ` · reply by ${formatDate(r.response_due_at)}`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <Status map={RFQ_STATUS} value={r.status} />
                  {canSource && r.status === "draft" && (
                    <>
                      <form action={sendRfq.bind(null, requirementId, r.id)}><Button type="submit" variant="ghost" size="sm">Mark sent</Button></form>
                      <form action={deleteDraftRfq.bind(null, requirementId, r.id)}><Button type="submit" variant="ghost" size="sm">Delete</Button></form>
                    </>
                  )}
                  {canSource && r.status === "sent" && (
                    <>
                      <Link href={`/requirements/${requirementId}/quotations/new?vendor=${r.vendor_id}`} className="px-2 text-sm text-primary hover:underline">Record reply</Link>
                      <form action={setRfqOutcome.bind(null, requirementId, r.id, "declined")}><Button type="submit" variant="ghost" size="sm">Declined</Button></form>
                      <form action={setRfqOutcome.bind(null, requirementId, r.id, "no_response")}><Button type="submit" variant="ghost" size="sm">No response</Button></form>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {canSource && (
            <details className="rounded-md border px-4 py-3">
              <summary className="flex cursor-pointer items-center gap-1.5 text-sm font-medium"><ChevronRight className="size-4 shrink-0 text-muted-foreground" />Add an RFQ</summary>
              <ActionForm action={addRfq.bind(null, requirementId)} submitLabel="Add RFQ" resetOnSuccess className="mt-4 grid gap-4 sm:grid-cols-3">
                <SelectField label="Vendor" name="vendor_id" id="rfq-vendor" options={(vendors ?? []).map((v) => ({ value: v.id, label: `${v.name} (${v.vendor_code})` }))} placeholder="Choose" required />
                <Field label="Reply by" name="response_due_at" type="date" />
                <Field label="Notes" name="notes" id="rfq-notes" />
              </ActionForm>
            </details>
          )}
        </section>
      </div>
    </Section>
  );
}
