import { ACTION_ICONS } from "@/components/icons";
import { ChevronRight } from "lucide-react";
import { EmptyRow } from "@/components/empty-state";
import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import type { Metadata } from "next";
import { AuditHistory } from "@/components/audit-history";
import { ConfirmAction } from "@/components/confirm-action";
import { RuledTotals } from "@/components/money";
import { NextSentence } from "@/components/next-step";
import { StageLine } from "@/components/stage-line";
import { Code } from "@/components/code";
import { DocumentsPanel } from "@/components/documents-panel";
import { Field, SelectField, TextAreaField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { ReceivingProgress } from "@/components/receiving-progress";
import { Status } from "@/components/status";
import { StatusBadge } from "@/components/status-badge";
import { Section } from "@/components/section";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { canReadCommercial, PO_TRACKING_ROLES, type Role } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/current-user";
import { isMine, stageOfPurchaseOrder } from "@/lib/stage";
import { loadPoFacts } from "@/lib/stage-data";
import { formatDate, formatDateTime, formatMoney, formatQuantity, todayJakarta } from "@/lib/format";
import { ALL_ACTIVITY_TYPES, INVOICE_TYPES, labelOf, PAYMENT_STATE, PO_STATUS, TRACKING_TYPES } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { cancelPurchaseOrder, closePurchaseOrder, recordInvoice, updatePurchaseOrder } from "../actions";

/** "PO-X16G3 · Delta Access X16G3" in the tab (audit #15). po_tracking serves every role that may open the PO. */
export async function generateMetadata({ params }: PageProps<"/purchase-orders/[id]">): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("po_tracking").select("po_number, vendor_name").eq("purchase_order_id", id).eq("line_no", 1).maybeSingle();
  return { title: data ? `${data.po_number} · ${data.vendor_name}` : "Purchase order" };
}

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
        cancel={
          isProcurement && po.status === "issued" && (
            <ConfirmAction
              trigger="Cancel…"
              title={`Cancel ${po.po_number}?`}
              consequence="Only possible while no invoice is recorded and no goods are received. The PO stays in the records as cancelled."
              confirmLabel="Cancel PO"
              action={cancelPurchaseOrder.bind(null, id)}
            >
              <Input name="reason" placeholder="Reason" aria-label="Reason for cancelling" required />
            </ConfirmAction>
          )
        }
      />
      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 content-start gap-10">
          <Section
            title="Lines"
            count={po.purchase_order_items.length}
            aside={pr && <Link href={`/purchase-requests/${pr.id}`} className="text-primary hover:underline">Purchase request {pr.pr_number}</Link>}
          >
              <div className="overflow-x-auto">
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
                  </TableBody>
                </Table>
              </div>
              <RuledTotals
                currency={po.currency_code}
                subtotal={totals?.subtotal}
                components={[
                  { label: "Discount", amount: po.discount_amount, sign: "−" },
                  { label: "Tax", amount: po.tax_amount },
                  { label: "Shipping", amount: po.shipping_amount },
                  { label: "Other costs", amount: po.other_costs },
                ]}
                total={totals?.total}
              />
              <p className="text-xs text-muted-foreground">Lines and amounts come from the approved purchase request and cannot change (D-09).</p>
          </Section>

          <ReceivingProgress poId={id} />

          <Section title="Invoices & payments" count={(invoices ?? []).length}><div className="grid gap-5">
              <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm sm:grid-cols-4">
                <Figure label="PO total" value={money(summary?.total)} />
                <Figure label="Invoiced (net of down payments)" value={money(summary?.invoiced_net)} />
                <Figure label="Paid" value={money(summary?.paid)} />
                <Figure label="Outstanding on invoices" value={money(summary?.outstanding)} strong />
              </dl>
              <div className="overflow-x-auto">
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
                    {(invoices ?? []).length === 0 && <EmptyRow colSpan={6}>No invoices yet.</EmptyRow>}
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
                  <summary className="flex cursor-pointer items-center gap-1.5 text-sm font-medium"><ChevronRight className="size-4 shrink-0 text-muted-foreground" />Record invoice</summary>
                  <ActionForm action={recordInvoice.bind(null, id)} submitLabel="Record invoice" submitIcon={<ACTION_ICONS.invoice />} className="mt-4 grid gap-4 sm:grid-cols-4">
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
            </div></Section>

          <Section title="Order details">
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
            </Section>
          <DocumentsPanel parentType="purchase_order" parentId={id} pagePath={`/purchase-orders/${id}`} canAttach={isProcurement} />
        </div>

        <aside className="grid min-w-0 content-start gap-10">
          {isProcurement && po.status === "issued" && (
            <Section title="Short-close">
              <ActionForm action={closePurchaseOrder.bind(null, id)} submitLabel="Close PO" submitVariant="outline" className="grid gap-2 text-sm">
                <p className="text-muted-foreground">When the rest will not be delivered (D-41). Invoices can still be recorded.</p>
                <Input name="reason" placeholder="Reason" aria-label="Reason for closing" required />
              </ActionForm>
            </Section>
          )}
          <Activities poId={id} />
          <AuditHistory tables={["purchase_orders", "purchase_order_items"]} recordId={id} />
        </aside>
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
        po={{ id, po_number: head.po_number ?? "", status: head.status ?? "", po_date: head.po_date, expected_delivery_date: head.expected_delivery_date, vendor_name: head.vendor_name ?? "" }}
        requirement={head.requirement_id ? { id: head.requirement_id, code: head.requirement_code ?? "", title: head.requirement_title ?? "" } : null}
        extra={head.project_code ? `Project ${head.project_code} ${head.project_name}` : "Internal"}
      />
      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 content-start gap-10">
          <ReceivingProgress poId={id} />
        </div>
        <aside className="grid min-w-0 content-start gap-10">
          <Activities poId={id} />
        </aside>
      </div>
    </>
  );
}

async function Header({
  po,
  requirement,
  extra,
  cancel,
}: {
  po: { id?: string; po_number: string; status: string; po_date: string | null; expected_delivery_date: string | null; vendor_name: string };
  requirement: { id: string; code: string; title: string } | null;
  extra: string;
  cancel?: React.ReactNode;
}) {
  const user = await requireUser();
  const supabase = await createClient();
  const facts = po.id ? await loadPoFacts(supabase, [{ id: po.id, status: po.status }]) : null;
  const progress = stageOfPurchaseOrder(facts?.get(po.id!) ?? { status: po.status, lines: [] });
  const mine = !!progress.next && isMine(progress.next.owner, user.roles as Role[]);
  return (
    <>
      {requirement ? (
        <BackLink href={`/requirements/${requirement.id}`}><Code>{requirement.code}</Code> {requirement.title}</BackLink>
      ) : (
        <BackLink href="/purchase-orders">Purchase orders</BackLink>
      )}
      <PageHeader
        code={po.po_number}
        title={po.vendor_name}
        meta={`PO date ${formatDate(po.po_date)}${po.expected_delivery_date ? ` · expected ${formatDate(po.expected_delivery_date)}` : ""} · ${extra}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Status map={PO_STATUS} value={po.status} />
            {cancel}
          </div>
        }
        stage={<StageLine stage={progress.stage} next={progress.next} variant="full" />}
        next={<NextSentence step={progress.next} mine={mine} />}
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
    <Section
      title="Activities"
      count={(rows ?? []).length}
      aside={<Link href={`/activities/new?purchase_order=${poId}`} className="text-primary hover:underline">Log activity</Link>}
    >
      <div className="grid gap-2 text-sm">
        {(rows ?? []).length === 0 && <p className="text-muted-foreground">None linked to this PO.</p>}
        {(rows ?? []).map((a) => (
          <Link key={a.id} href={`/activities/${a.id}`} className="grid hover:underline">
            <span className="font-medium text-primary">{a.title}</span>
            <span className="text-xs text-muted-foreground">{labelOf(ALL_ACTIVITY_TYPES, a.activity_type)} · {formatDateTime(a.occurred_at)}</span>
          </Link>
        ))}
      </div>
    </Section>
  );
}

function Figure({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="border-l-2 pl-3">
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
