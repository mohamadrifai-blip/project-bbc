import { ACTION_ICONS } from "@/components/icons";
import type { Metadata } from "next";
import { EmptyRow } from "@/components/empty-state";
import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { AuditHistory } from "@/components/audit-history";
import { ConfirmAction } from "@/components/confirm-action";
import { RuledTotals } from "@/components/money";
import { Code } from "@/components/code";
import { EditDialog } from "@/components/edit-dialog";
import { DocumentsPanel } from "@/components/documents-panel";
import { Field, SelectField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { Status } from "@/components/status";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Facts, Section } from "@/components/section";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { formatDate, formatMoney, formatQuantity, todayJakarta } from "@/lib/format";
import { QUOTATION_STATUS } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { addLine, removeLine, reviseQuotation, updateLinePrice, updateQuotation, withdrawQuotation } from "../actions";
import { QuotationFields, rfqOptions } from "../quotation-fields";

/** The record's own name in the browser tab (audit #15); RLS decides whether it is found. */
export async function generateMetadata({ params }: PageProps<"/quotations/[id]">): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("quotations").select("revision_number, vendors(name)").eq("id", id).maybeSingle();
  return { title: data ? `${data.vendors?.name ?? "Quotation"} · revision ${data.revision_number}` : "Quotation" };
}

export default async function QuotationPage({ params }: PageProps<"/quotations/[id]">) {
  const user = await requireRole(["procurement", "approver", "admin"]);
  const { id } = await params;
  const supabase = await createClient();
  const { data: q } = await supabase
    .from("quotations")
    .select(
      "*, vendors(id, name, vendor_code, status), requirements(id, requirement_code, title, requirement_items(id, line_no, description)), quotation_items(*, units(code), categories(name))",
    )
    .eq("id", id)
    .order("line_no", { referencedTable: "quotation_items" })
    .maybeSingle();
  if (!q) notFound();

  const [{ data: totals }, { data: chain }, { data: currencies }, { data: rfqs }, { data: categories }, { data: units }] = await Promise.all([
    supabase.from("quotation_totals").select("*").eq("quotation_id", id).maybeSingle(),
    supabase
      .from("quotations")
      .select("id, revision_number, status, quotation_date, created_at")
      .eq("requirement_id", q.requirement_id)
      .eq("vendor_id", q.vendor_id)
      .order("revision_number", { ascending: false }),
    supabase.from("currencies").select("code").eq("is_active", true).order("code"),
    supabase.from("rfqs").select("id, rfq_number, vendors(name)").eq("requirement_id", q.requirement_id).eq("vendor_id", q.vendor_id),
    supabase.from("categories").select("id, name").eq("is_active", true).order("name"),
    supabase.from("units").select("id, code, name").eq("is_active", true).order("code"),
  ]);

  const canEdit = user.roles.includes("procurement") && q.status === "active";
  const reqItem = new Map((q.requirements?.requirement_items ?? []).map((i) => [i.id, i]));
  const path = `/quotations/${id}`;

  return (
    <>
      <BackLink href={`/requirements/${q.requirement_id}`}><Code>{q.requirements?.requirement_code}</Code> {q.requirements?.title}</BackLink>
      <PageHeader
        title={`${q.vendors?.name} · revision ${q.revision_number}`}
        description={[q.vendor_quotation_number && `Vendor ref. ${q.vendor_quotation_number}`, `dated ${formatDate(q.quotation_date)}`].filter(Boolean).join(" · ")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {totals?.is_expired && <StatusBadge tone="warning">Expired {formatDate(q.valid_until)}</StatusBadge>}
            {q.vendors?.status === "blocked" && <StatusBadge tone="danger">Vendor blocked</StatusBadge>}
            <Status map={QUOTATION_STATUS} value={q.status} />
            {canEdit && (
              <ConfirmAction
                trigger="Withdraw…"
                title={`Withdraw ${q.vendors?.name}'s revision ${q.revision_number}?`}
                consequence="It stays in the history but can no longer be compared or used for a purchase request."
                confirmLabel="Withdraw quotation"
                action={withdrawQuotation.bind(null, id)}
              >
                <Input name="reason" placeholder="Reason" aria-label="Reason for withdrawing" required />
              </ConfirmAction>
            )}
            {canEdit && <Button asChild><Link href={`/quotations/${id}/purchase-request`}><ACTION_ICONS.purchaseRequest />Create purchase request</Link></Button>}
          </div>
        }
      />
      {q.status === "withdrawn" && <p className="mb-6 text-sm text-tone-danger-fg">Withdrawn: {q.withdraw_reason}</p>}

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 content-start gap-10">
          <Section
            title="Lines"
            count={q.quotation_items.length}
            aside={canEdit && (
              <EditDialog title="Add a line" label="Add line" submitLabel="Add line" icon={<ACTION_ICONS.create />} action={addLine.bind(null, id)} resetOnSuccess>
                <div className="grid items-start gap-4 sm:grid-cols-3">
                  <Field label="Description" name="description" id="line-description" required className="sm:col-span-3" />
                  <SelectField label="Answers item" name="requirement_item_id" options={(q.requirements?.requirement_items ?? []).map((i) => ({ value: i.id, label: `${i.line_no}. ${i.description}` }))} placeholder="Extra / alternative" />
                  <SelectField label="Category" name="category_id" options={(categories ?? []).map((c) => ({ value: c.id, label: c.name }))} placeholder="Choose" required />
                  <SelectField label="Unit" name="unit_id" options={(units ?? []).map((u) => ({ value: u.id, label: `${u.code} · ${u.name}` }))} placeholder="Choose" required />
                  <Field label="Quantity" name="quantity" id="line-quantity" type="number" min="0.001" step="any" required />
                  <Field label="Unit price" name="unit_price" id="line-unit-price" type="number" min={0} step="0.01" required />
                  <Field label="Line discount" name="discount_amount" id="line-discount" type="number" min={0} step="0.01" defaultValue={0} />
                </div>
              </EditDialog>
            )}
          >
            <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">#</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Answers</TableHead>
                      <TableHead className="text-right">Quantity</TableHead>
                      <TableHead className="text-right">Unit price</TableHead>
                      <TableHead className="text-right">Discount</TableHead>
                      <TableHead className="text-right">Line total</TableHead>
                      {canEdit && <TableHead />}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {q.quotation_items.length === 0 && (
                      <EmptyRow colSpan={8}>No lines.</EmptyRow>
                    )}
                    {q.quotation_items.map((l) => {
                      const answers = l.requirement_item_id ? reqItem.get(l.requirement_item_id) : null;
                      return (
                        <TableRow key={l.id}>
                          <TableCell className="tabular text-muted-foreground">{l.line_no}</TableCell>
                          <TableCell className="whitespace-normal font-medium">{l.description}</TableCell>
                          <TableCell className="text-muted-foreground">{answers ? `Item ${answers.line_no}` : "Extra / alternative"}</TableCell>
                          <TableCell className="tabular text-right">{formatQuantity(l.quantity)} {l.units?.code}</TableCell>
                          <TableCell className="tabular text-right">{formatMoney(l.unit_price)}</TableCell>
                          <TableCell className="tabular text-right">{formatMoney(l.discount_amount)}</TableCell>
                          <TableCell className="tabular text-right font-medium">{formatMoney(l.line_total)}</TableCell>
                          {canEdit && (
                            <TableCell>
                              <div className="flex items-center justify-end gap-1">
                                <EditDialog title={`Edit line ${l.line_no}`} action={updateLinePrice.bind(null, id, l.id)}>
                                  <div className="grid items-start gap-4 sm:grid-cols-3">
                                    <Field label="Quantity" name="quantity" type="number" min="0.001" step="any" defaultValue={l.quantity} required />
                                    <Field label="Unit price" name="unit_price" type="number" min={0} step="0.01" defaultValue={l.unit_price} required />
                                    <Field label="Line discount" name="discount_amount" type="number" min={0} step="0.01" defaultValue={l.discount_amount} />
                                  </div>
                                </EditDialog>
                                <form action={removeLine.bind(null, id, l.id)}>
                                  <Button type="submit" variant="ghost" size="sm">Remove</Button>
                                </form>
                              </div>
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
          </Section>

          <Section
            title="Terms"
            aside={canEdit && (
              <EditDialog title="Edit terms" action={updateQuotation.bind(null, id)}>
                <QuotationFields value={q} currencies={(currencies ?? []).map((c) => c.code)} rfqs={rfqOptions(rfqs ?? [])} today={todayJakarta()} />
              </EditDialog>
            )}
          >
            <Facts
              items={[
                { label: "Vendor's quotation no.", value: q.vendor_quotation_number },
                { label: "Quotation date", value: formatDate(q.quotation_date) },
                { label: "Valid until", value: q.valid_until && formatDate(q.valid_until) },
                { label: "Currency", value: q.currency_code },
                { label: "RFQ", value: rfqOptions(rfqs ?? []).find((r) => r.value === q.rfq_id)?.label },
                { label: "Vendor reference", value: q.vendor_sales_reference },
                { label: "Total printed on the quote", value: q.stated_total_amount !== null && formatMoney(q.stated_total_amount, q.currency_code) },
                { label: "Incoterm", value: q.incoterm && `${q.incoterm}${q.incoterm_place ? ` ${q.incoterm_place}` : ""}` },
                { label: "Lead time", value: [q.delivery_lead_time, q.lead_time_days !== null && `${q.lead_time_days} days`].filter(Boolean).join(" · ") },
                { label: "Payment terms", value: q.payment_terms },
                { label: "Warranty", value: q.warranty_terms },
                { label: "Notes", value: q.commercial_notes },
              ]}
            />
          </Section>
          <DocumentsPanel parentType="quotation" parentId={id} pagePath={path} canAttach={canEdit} />
        </div>

        <aside className="grid min-w-0 content-start gap-10">
          <Section title="Total"><div className="grid gap-2 text-sm">
              <RuledTotals
                currency={q.currency_code}
                subtotal={totals?.subtotal}
                components={[
                  { label: "Discount", amount: q.discount_amount, sign: "−" },
                  { label: "Tax", amount: q.tax_amount },
                  { label: "Shipping", amount: q.shipping_amount },
                  { label: "Other costs", amount: q.other_costs },
                ]}
                total={totals?.total}
              />
              {totals?.total_mismatch && (
                <p className="text-tone-warning-fg">The quote prints {formatMoney(q.stated_total_amount, q.currency_code)}. Check the lines and charges.</p>
              )}
              <p className="text-xs text-muted-foreground">
                Valid until {formatDate(q.valid_until)}{q.incoterm && ` · ${q.incoterm}${q.incoterm_place ? ` ${q.incoterm_place}` : ""}`}
              </p>
            </div></Section>

          {canEdit && (
            <Section title="Changes from the vendor"><div className="grid gap-4 text-sm">
                <form action={reviseQuotation.bind(null, id)} className="grid gap-2">
                  <p className="text-muted-foreground">The vendor sent a new version: copy this one as revision {q.revision_number + 1}. This one stays in the history.</p>
                  <Button type="submit" variant="outline" className="justify-self-start">Create revision</Button>
                </form>
              </div></Section>
          )}

          <Section title="From this vendor">
              <ol className="grid gap-2 text-sm">
                {(chain ?? []).map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2">
                    {c.id === id ? <span className="font-medium">Revision {c.revision_number}</span> : <Link href={`/quotations/${c.id}`} className="text-primary hover:underline">Revision {c.revision_number}</Link>}
                    <Status map={QUOTATION_STATUS} value={c.status} />
                  </li>
                ))}
              </ol>
            </Section>
          <AuditHistory tables={["quotations", "quotation_items"]} recordId={id} />
        </aside>
      </div>
    </>
  );
}


