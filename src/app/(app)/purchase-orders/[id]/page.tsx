import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AuditHistory } from "@/components/audit-history";
import { Code } from "@/components/code";
import { DocumentsPanel } from "@/components/documents-panel";
import { Field, SelectField, TextAreaField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { Status } from "@/components/status";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { canReadCommercial, PO_TRACKING_ROLES } from "@/lib/auth/permissions";
import { formatDate, formatDateTime, formatMoney, formatQuantity, todayJakarta } from "@/lib/format";
import { ACTIVITY_TYPES, INVOICE_TYPES, labelOf, PAYMENT_STATE, PO_STATUS, TRACKING_TYPES } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { cancelPurchaseOrder, closePurchaseOrder, recordInvoice, updatePurchaseOrder } from "../actions";

export const metadata = { title: "Purchase order · Procurement Hub" };

export default async function PurchaseOrderPage({ params }: PageProps<"/purchase-orders/[id]">) {
  const user = await requireRole(PO_TRACKING_ROLES);
  const { id } = await params;
  return canReadCommercial(user.roles) ? <CommercialView id={id} isProcurement={user.roles.includes("procurement")} /> : <TrackingView id={id} />;
}

async function CommercialView({ id, isProcurement }: { id: string; isProcurement: boolean }) {
  const supabase = await createClient();
  const { data: po } = await supabase
    .from("purchase_orders")
    .select(
      "*, vendors(id, name), companies(code, legal_name), purchase_requests(id, pr_number, requirement_id, requirements(id, requirement_code, title, projects(id, project_code, name))), purchase_order_items(*, units(code))",
    )
    .eq("id", id)
    .order("line_no", { referencedTable: "purchase_order_items" })
    .maybeSingle();
  if (!po) notFound();
  const [{ data: totals }, { data: summary }, { data: invoices }] = await Promise.all([
    supabase.from("purchase_order_totals").select("*").eq("purchase_order_id", id).maybeSingle(),
    supabase.from("po_financial_summary").select("*").eq("purchase_order_id", id).maybeSingle(),
    supabase
      .from("invoices")
      .select("id, vendor_invoice_number, invoice_type, invoice_date, due_date, total_amount, down_payment_deducted, status, status_reason")
      .eq("purchase_order_id", id)
      .order("invoice_date"),
  ]);
  const { data: balances } = await supabase.from("invoice_balances").select("*").in("invoice_id", (invoices ?? []).map((i) => i.id));
  const balanceOf = new Map((balances ?? []).map((b) => [b.invoice_id, b]));
  const pr = po.purchase_requests;
  const req = pr?.requirements;
  const canInvoice = isProcurement && (po.status === "issued" || po.status === "closed");
  const canEdit = isProcurement && po.status === "issued";
  const money = (v: number | null | undefined) => formatMoney(v, po.currency_code);
  const dpLeft =
    (invoices ?? []).filter((i) => i.status === "recorded" && i.invoice_type === "down_payment").reduce((a, i) => a + Number(i.total_amount), 0) -
    (invoices ?? []).filter((i) => i.status === "recorded").reduce((a, i) => a + Number(i.down_payment_deducted), 0);

  return (
    <>
      <Header
        po={{ ...po, vendor_name: po.vendors?.name ?? "" }}
        requirement={req ? { id: req.id, code: req.requirement_code ?? "", title: req.title } : null}
        extra={`${po.companies?.code} ${po.companies?.legal_name} · ${po.currency_code}${pr ? ` · from ${pr.pr_number}` : " · legacy"}`}
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        <div className="grid min-w-0 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle>Lines</CardTitle>
              {pr && <Link href={`/purchase-requests/${pr.id}`} className="text-sm text-primary hover:underline">Purchase request {pr.pr_number}</Link>}
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">#</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead className="text-right">Ordered</TableHead>
                      <TableHead className="text-right">Unit price</TableHead>
                      <TableHead className="text-right">Discount</TableHead>
                      <TableHead className="text-right">Line total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {po.purchase_order_items.map((l) => (
                      <TableRow key={l.id}>
                        <TableCell className="tabular text-muted-foreground">{l.line_no}</TableCell>
                        <TableCell className="whitespace-normal">
                          <span className="font-medium">{l.description}</span>
                          <span className="block text-xs text-muted-foreground">{labelOf(TRACKING_TYPES, l.tracking_type)}</span>
                        </TableCell>
                        <TableCell className="tabular text-right">{formatQuantity(l.quantity_ordered)} {l.units?.code}</TableCell>
                        <TableCell className="tabular text-right">{formatMoney(l.unit_price)}</TableCell>
                        <TableCell className="tabular text-right">{formatMoney(l.discount_amount)}</TableCell>
                        <TableCell className="tabular text-right font-medium">{formatMoney(l.line_total)}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="bg-muted/30">
                      <TableCell colSpan={5} className="text-right text-muted-foreground">
                        Lines {formatMoney(totals?.subtotal)} − discount {formatMoney(po.discount_amount)} + tax {formatMoney(po.tax_amount)} + shipping {formatMoney(po.shipping_amount)} + other {formatMoney(po.other_costs)}
                      </TableCell>
                      <TableCell className="tabular text-right text-base font-semibold">{money(totals?.total)}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Lines and amounts come from the approved purchase request and cannot change (D-09). Shipping and receiving arrive in Milestone 6.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Invoices &amp; payments</CardTitle></CardHeader>
            <CardContent className="grid gap-4">
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <Figure label="PO total" value={money(summary?.total)} />
                <Figure label="Invoiced (net of down payments)" value={money(summary?.invoiced_net)} />
                <Figure label="Paid" value={money(summary?.paid)} />
                <Figure label="Outstanding on invoices" value={money(summary?.outstanding)} strong />
              </dl>
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Due</TableHead>
                      <TableHead className="text-right">Payable</TableHead>
                      <TableHead className="text-right">Outstanding</TableHead>
                      <TableHead>State</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(invoices ?? []).length === 0 && <TableRow><TableCell colSpan={6} className="text-muted-foreground">No invoices yet.</TableCell></TableRow>}
                    {(invoices ?? []).map((i) => {
                      const b = balanceOf.get(i.id);
                      return (
                        <TableRow key={i.id} className={i.status === "cancelled" ? "text-muted-foreground" : undefined}>
                          <TableCell>
                            <Link href={`/invoices/${i.id}`} className="font-medium text-primary hover:underline">{i.vendor_invoice_number}</Link>
                            {i.invoice_type === "down_payment" && <StatusBadge tone="neutral" className="ml-2">Down payment</StatusBadge>}
                          </TableCell>
                          <TableCell className="tabular">{formatDate(i.invoice_date)}</TableCell>
                          <TableCell className="tabular">
                            {formatDate(i.due_date)} {b?.is_overdue && <StatusBadge tone="danger">Overdue</StatusBadge>}
                          </TableCell>
                          <TableCell className="tabular text-right">{formatMoney(b?.payable_amount)}</TableCell>
                          <TableCell className="tabular text-right">{formatMoney(b?.outstanding_amount)}</TableCell>
                          <TableCell>{b?.payment_state && <Status map={PAYMENT_STATE} value={b.payment_state} />}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              {canInvoice && (
                <details className="rounded-md border p-4" open={(invoices ?? []).length === 0}>
                  <summary className="cursor-pointer text-sm font-medium">Record invoice</summary>
                  <ActionForm action={recordInvoice.bind(null, id)} submitLabel="Record invoice" className="mt-4 grid gap-4 sm:grid-cols-4">
                    <Field label="Vendor invoice number" name="vendor_invoice_number" required className="sm:col-span-2" />
                    <SelectField label="Type" name="invoice_type" options={INVOICE_TYPES} defaultValue="standard" />
                    <div />
                    <Field label="Invoice date" name="invoice_date" type="date" defaultValue={todayJakarta()} required />
                    <Field label="Due date" name="due_date" type="date" />
                    <div className="sm:col-span-2" />
                    <Field label="Subtotal" name="subtotal" type="number" min={0} step="0.01" required />
                    <Field label="Tax (VAT)" name="tax_amount" type="number" min={0} step="0.01" defaultValue={0} />
                    <Field label="Other charges" name="other_charges" type="number" min={0} step="0.01" defaultValue={0} />
                    <Field label="Total" name="total_amount" type="number" min={0} step="0.01" required hint="As printed: subtotal + tax + other." />
                    <Field label="Withholding tax" name="withholding_tax_amount" type="number" min={0} step="0.01" defaultValue={0} hint="Optional (D-11)." />
                    <Field
                      label="Down payment deducted"
                      name="down_payment_deducted"
                      type="number"
                      min={0}
                      step="0.01"
                      defaultValue={0}
                      hint={dpLeft > 0 ? `${money(dpLeft)} of down payment left to deduct.` : "No down payment to deduct."}
                    />
                    <div className="grid gap-1.5 sm:col-span-2">
                      <Label htmlFor="invoice-file">Invoice PDF (optional)</Label>
                      <Input id="invoice-file" type="file" name="file" accept=".pdf,.jpg,.jpeg,.png" />
                    </div>
                    <TextAreaField label="Notes" name="notes" className="sm:col-span-4" />
                    <p className="text-xs text-muted-foreground sm:col-span-4">
                      {money(summary?.not_invoiced)} is left to invoice on this PO. The number is checked for duplicates from this vendor.
                    </p>
                  </ActionForm>
                </details>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Order details</CardTitle></CardHeader>
            <CardContent>
              {canEdit ? (
                <ActionForm action={updatePurchaseOrder.bind(null, id)} submitLabel="Save changes" className="grid gap-4 sm:grid-cols-4">
                  <Field label="Vendor reference" name="vendor_reference" defaultValue={po.vendor_reference ?? ""} hint="Their order or sales-contract number." className="sm:col-span-2" />
                  <Field label="Expected delivery" name="expected_delivery_date" type="date" defaultValue={po.expected_delivery_date ?? ""} />
                  <div />
                  <Field label="Ship via" name="ship_via" defaultValue={po.ship_via ?? ""} className="sm:col-span-2" />
                  <Field label="Rate to IDR" name="exchange_rate_to_base" type="number" min={0} step="any" defaultValue={po.exchange_rate_to_base ?? ""} hint="Optional commitment rate (D-14)." />
                  <Field label="Rate date" name="exchange_rate_date" type="date" defaultValue={po.exchange_rate_date ?? ""} />
                  <TextAreaField label="Ship to" name="ship_to" defaultValue={po.ship_to ?? ""} className="sm:col-span-2" />
                  <TextAreaField label="Notes" name="notes" defaultValue={po.notes ?? ""} className="sm:col-span-2" />
                </ActionForm>
              ) : (
                <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                  <Fact label="Vendor reference" value={po.vendor_reference} />
                  <Fact label="Expected delivery" value={formatDate(po.expected_delivery_date)} />
                  <Fact label="Ship via" value={po.ship_via} />
                  <Fact label="Rate to IDR" value={po.exchange_rate_to_base ? `${po.exchange_rate_to_base} on ${formatDate(po.exchange_rate_date)}` : null} />
                  <Fact label="Ship to" value={po.ship_to} />
                  <Fact label="Notes" value={po.notes} />
                </dl>
              )}
              <dl className="mt-4 grid gap-x-6 gap-y-3 border-t pt-4 text-sm sm:grid-cols-2">
                <Fact label="Payment terms" value={po.payment_terms} />
                <Fact label="Incoterm" value={[po.incoterm, po.incoterm_place].filter(Boolean).join(" ")} />
                {totals?.total_base != null && <Fact label="Total in IDR (commitment rate)" value={formatMoney(totals.total_base, "IDR")} />}
              </dl>
            </CardContent>
          </Card>
          <DocumentsPanel parentType="purchase_order" parentId={id} pagePath={`/purchase-orders/${id}`} canAttach={isProcurement} />
        </div>

        <div className="grid content-start gap-6">
          <Activities poId={id} />
          {isProcurement && po.status === "issued" && (
            <Card>
              <CardHeader><CardTitle>Close or cancel</CardTitle></CardHeader>
              <CardContent className="grid gap-4 text-sm">
                <ActionForm action={closePurchaseOrder.bind(null, id)} submitLabel="Close PO" submitVariant="outline" className="grid gap-2">
                  <p className="text-muted-foreground">Short-close when the rest will not be delivered (D-41). Invoices can still be recorded.</p>
                  <Input name="reason" placeholder="Reason" aria-label="Reason for closing" required />
                </ActionForm>
                <details className="border-t pt-4">
                  <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Cancel this purchase order</summary>
                  <ActionForm action={cancelPurchaseOrder.bind(null, id)} submitLabel="Cancel PO" submitVariant="destructive" className="mt-3 grid gap-2">
                    <p className="text-muted-foreground">Only with no invoices recorded.</p>
                    <Input name="reason" placeholder="Reason" aria-label="Reason for cancelling" required />
                  </ActionForm>
                </details>
              </CardContent>
            </Card>
          )}
          <AuditHistory tables={["purchase_orders", "purchase_order_items"]} recordId={id} />
        </div>
      </div>
    </>
  );
}

/** Project, Shipping and Warehouse: the same order without prices, invoices or payments (D-26). */
async function TrackingView({ id }: { id: string }) {
  const supabase = await createClient();
  const { data: lines } = await supabase.from("po_tracking").select("*").eq("purchase_order_id", id).order("line_no");
  const head = lines?.[0];
  if (!head) notFound();
  return (
    <>
      <Header
        po={{ po_number: head.po_number ?? "", status: head.status ?? "", po_date: head.po_date, expected_delivery_date: head.expected_delivery_date, vendor_name: head.vendor_name ?? "" }}
        requirement={head.requirement_id ? { id: head.requirement_id, code: head.requirement_code ?? "", title: head.requirement_title ?? "" } : null}
        extra={head.project_code ? `Project ${head.project_code} ${head.project_name}` : "Internal"}
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        <Card className="min-w-0">
          <CardHeader><CardTitle>Lines</CardTitle></CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">#</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Ordered</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(lines ?? []).map((l) => (
                    <TableRow key={l.purchase_order_item_id}>
                      <TableCell className="tabular text-muted-foreground">{l.line_no}</TableCell>
                      <TableCell className="whitespace-normal font-medium">{l.description}</TableCell>
                      <TableCell>{labelOf(TRACKING_TYPES, l.tracking_type)}</TableCell>
                      <TableCell className="tabular text-right">{formatQuantity(l.quantity_ordered)} {l.unit_code}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Shipped and received quantities arrive with shipping and receiving in Milestone 6.</p>
          </CardContent>
        </Card>
        <Activities poId={id} />
      </div>
    </>
  );
}

function Header({
  po,
  requirement,
  extra,
}: {
  po: { po_number: string; status: string; po_date: string | null; expected_delivery_date: string | null; vendor_name: string };
  requirement: { id: string; code: string; title: string } | null;
  extra: string;
}) {
  return (
    <>
      {requirement ? (
        <Link href={`/requirements/${requirement.id}`} className="text-sm text-muted-foreground hover:underline">
          ← <Code>{requirement.code}</Code> {requirement.title}
        </Link>
      ) : (
        <Link href="/purchase-orders" className="text-sm text-muted-foreground hover:underline">← Purchase orders</Link>
      )}
      <PageHeader
        title={`${po.po_number} · ${po.vendor_name}`}
        description={`PO date ${formatDate(po.po_date)}${po.expected_delivery_date ? ` · expected ${formatDate(po.expected_delivery_date)}` : ""} · ${extra}`}
        actions={<Status map={PO_STATUS} value={po.status} />}
      />
    </>
  );
}

async function Activities({ poId }: { poId: string }) {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("activities")
    .select("id, title, activity_type, occurred_at")
    .eq("purchase_order_id", poId)
    .order("occurred_at", { ascending: false });
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>Activities</CardTitle>
        <Link href={`/activities/new?purchase_order=${poId}`} className="text-sm text-primary hover:underline">Log activity</Link>
      </CardHeader>
      <CardContent className="grid gap-2 text-sm">
        {(rows ?? []).length === 0 && <p className="text-muted-foreground">None linked to this PO.</p>}
        {(rows ?? []).map((a) => (
          <Link key={a.id} href={`/activities/${a.id}`} className="grid hover:underline">
            <span className="font-medium text-primary">{a.title}</span>
            <span className="text-xs text-muted-foreground">{labelOf(ACTIVITY_TYPES, a.activity_type)} · {formatDateTime(a.occurred_at)}</span>
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}

function Figure({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-md border p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={`tabular ${strong ? "text-base font-semibold" : "font-medium"}`}>{value}</dd>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="whitespace-pre-line">{value || "—"}</dd>
    </div>
  );
}
