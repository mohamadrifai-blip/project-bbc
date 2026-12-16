import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AuditHistory } from "@/components/audit-history";
import { Code } from "@/components/code";
import { DocumentsPanel } from "@/components/documents-panel";
import { Field, SelectField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { Status } from "@/components/status";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { formatDate, formatMoney, formatQuantity, todayJakarta } from "@/lib/format";
import { QUOTATION_STATUS } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { addLine, removeLine, reviseQuotation, updateLinePrice, updateQuotation, withdrawQuotation } from "../actions";
import { QuotationFields, rfqOptions } from "../quotation-fields";

export const metadata = { title: "Quotation · Procurement Hub" };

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
      <Link href={`/requirements/${q.requirement_id}`} className="text-sm text-muted-foreground hover:underline">
        ← <Code>{q.requirements?.requirement_code}</Code> {q.requirements?.title}
      </Link>
      <PageHeader
        title={`${q.vendors?.name} · revision ${q.revision_number}`}
        description={[q.vendor_quotation_number && `Vendor ref. ${q.vendor_quotation_number}`, `dated ${formatDate(q.quotation_date)}`].filter(Boolean).join(" · ")}
        actions={
          <div className="flex items-center gap-2">
            {totals?.is_expired && <StatusBadge tone="warning">Expired {formatDate(q.valid_until)}</StatusBadge>}
            {q.vendors?.status === "blocked" && <StatusBadge tone="danger">Vendor blocked</StatusBadge>}
            <Status map={QUOTATION_STATUS} value={q.status} />
            {canEdit && <Button asChild size="sm"><Link href={`/quotations/${id}/purchase-request`}>Create purchase request</Link></Button>}
          </div>
        }
      />
      {q.status === "withdrawn" && <p className="mb-6 text-sm text-tone-danger-fg">Withdrawn: {q.withdraw_reason}</p>}

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="grid min-w-0 gap-6">
          <Card>
            <CardHeader><CardTitle>Lines</CardTitle></CardHeader>
            <CardContent className="grid gap-4">
              <div className="overflow-x-auto rounded-md border">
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
                      <TableRow><TableCell colSpan={8} className="text-muted-foreground">No lines.</TableCell></TableRow>
                    )}
                    {q.quotation_items.map((l) => {
                      const answers = l.requirement_item_id ? reqItem.get(l.requirement_item_id) : null;
                      return (
                        <TableRow key={l.id}>
                          <TableCell className="tabular text-muted-foreground">{l.line_no}</TableCell>
                          <TableCell className="whitespace-normal font-medium">{l.description}</TableCell>
                          <TableCell className="text-muted-foreground">{answers ? `Item ${answers.line_no}` : "Extra / alternative"}</TableCell>
                          {canEdit ? (
                            <TableCell colSpan={3}>
                              <ActionForm action={updateLinePrice.bind(null, id, l.id)} submitLabel="Save" className="flex items-center justify-end gap-2">
                                <Input name="quantity" type="number" min="0.001" step="any" defaultValue={l.quantity} className="w-24" aria-label={`Quantity, line ${l.line_no}`} />
                                <Input name="unit_price" type="number" min={0} step="0.01" defaultValue={l.unit_price} className="w-32" aria-label={`Unit price, line ${l.line_no}`} />
                                <Input name="discount_amount" type="number" min={0} step="0.01" defaultValue={l.discount_amount} className="w-24" aria-label={`Discount, line ${l.line_no}`} />
                              </ActionForm>
                            </TableCell>
                          ) : (
                            <>
                              <TableCell className="tabular text-right">{formatQuantity(l.quantity)} {l.units?.code}</TableCell>
                              <TableCell className="tabular text-right">{formatMoney(l.unit_price)}</TableCell>
                              <TableCell className="tabular text-right">{formatMoney(l.discount_amount)}</TableCell>
                            </>
                          )}
                          <TableCell className="tabular text-right font-medium">{formatMoney(l.line_total)}</TableCell>
                          {canEdit && (
                            <TableCell className="text-right">
                              <form action={removeLine.bind(null, id, l.id)}>
                                <Button type="submit" variant="ghost" size="sm">Remove</Button>
                              </form>
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              {canEdit && (
                <details className="rounded-md border px-4 py-3">
                  <summary className="cursor-pointer text-sm font-medium">Add a line</summary>
                  <ActionForm action={addLine.bind(null, id)} submitLabel="Add line" resetOnSuccess className="mt-4 grid gap-4">
                    <div className="grid gap-4 sm:grid-cols-3">
                      <Field label="Description" name="description" id="line-description" required className="sm:col-span-3" />
                      <SelectField label="Answers item" name="requirement_item_id" options={(q.requirements?.requirement_items ?? []).map((i) => ({ value: i.id, label: `${i.line_no}. ${i.description}` }))} placeholder="Extra / alternative" />
                      <SelectField label="Category" name="category_id" options={(categories ?? []).map((c) => ({ value: c.id, label: c.name }))} placeholder="Choose" required />
                      <SelectField label="Unit" name="unit_id" options={(units ?? []).map((u) => ({ value: u.id, label: `${u.code} · ${u.name}` }))} placeholder="Choose" required />
                      <Field label="Quantity" name="quantity" id="line-quantity" type="number" min="0.001" step="any" required />
                      <Field label="Unit price" name="unit_price" id="line-unit-price" type="number" min={0} step="0.01" required />
                      <Field label="Line discount" name="discount_amount" id="line-discount" type="number" min={0} step="0.01" defaultValue={0} />
                    </div>
                  </ActionForm>
                </details>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Terms</CardTitle></CardHeader>
            <CardContent>
              <ActionForm action={updateQuotation.bind(null, id)} submitLabel="Save changes">
                <QuotationFields value={q} currencies={(currencies ?? []).map((c) => c.code)} rfqs={rfqOptions(rfqs ?? [])} today={todayJakarta()} disabled={!canEdit} />
              </ActionForm>
            </CardContent>
          </Card>
          <DocumentsPanel parentType="quotation" parentId={id} pagePath={path} canAttach={canEdit} />
        </div>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader><CardTitle>Total</CardTitle></CardHeader>
            <CardContent className="grid gap-2 text-sm">
              <Row label="Lines" value={formatMoney(totals?.subtotal)} />
              <Row label="Discount" value={`− ${formatMoney(q.discount_amount)}`} />
              <Row label="Tax" value={formatMoney(q.tax_amount)} />
              <Row label="Shipping" value={formatMoney(q.shipping_amount)} />
              <Row label="Other" value={formatMoney(q.other_costs)} />
              <div className="flex items-baseline justify-between border-t pt-2 text-base font-semibold">
                <span>Total</span>
                <span className="tabular">{formatMoney(totals?.total, q.currency_code)}</span>
              </div>
              {totals?.total_mismatch && (
                <p className="text-tone-warning-fg">The quote prints {formatMoney(q.stated_total_amount, q.currency_code)}. Check the lines and charges.</p>
              )}
              <p className="text-xs text-muted-foreground">
                Valid until {formatDate(q.valid_until)}{q.incoterm && ` · ${q.incoterm}${q.incoterm_place ? ` ${q.incoterm_place}` : ""}`}
              </p>
            </CardContent>
          </Card>

          {canEdit && (
            <Card>
              <CardHeader><CardTitle>Changes from the vendor</CardTitle></CardHeader>
              <CardContent className="grid gap-4 text-sm">
                <form action={reviseQuotation.bind(null, id)} className="grid gap-2">
                  <p className="text-muted-foreground">The vendor sent a new version: copy this one as revision {q.revision_number + 1}. This one stays in the history.</p>
                  <Button type="submit" variant="outline" className="justify-self-start">Create revision</Button>
                </form>
                <details className="border-t pt-4">
                  <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Withdraw this quotation</summary>
                  <ActionForm action={withdrawQuotation.bind(null, id)} submitLabel="Withdraw" submitVariant="destructive" className="mt-3 grid gap-3">
                    <Input name="reason" placeholder="Reason" aria-label="Reason for withdrawing" required />
                  </ActionForm>
                </details>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle>From this vendor</CardTitle></CardHeader>
            <CardContent>
              <ol className="grid gap-2 text-sm">
                {(chain ?? []).map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2">
                    {c.id === id ? <span className="font-medium">Revision {c.revision_number}</span> : <Link href={`/quotations/${c.id}`} className="text-primary hover:underline">Revision {c.revision_number}</Link>}
                    <Status map={QUOTATION_STATUS} value={c.status} />
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
          <AuditHistory tables={["quotations", "quotation_items"]} recordId={id} />
        </div>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular">{value}</span>
    </div>
  );
}
