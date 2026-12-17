import { ACTION_ICONS } from "@/components/icons";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import type { Metadata } from "next";
import { AuditHistory } from "@/components/audit-history";
import { ConfirmAction } from "@/components/confirm-action";
import { DocumentLink } from "@/components/document-link";
import { DocumentsPanel } from "@/components/documents-panel";
import { Field, SelectField, TextAreaField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { Status } from "@/components/status";
import { StatusBadge } from "@/components/status-badge";
import { Section } from "@/components/section";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requireRole } from "@/lib/auth/current-user";
import { COMMERCIAL_READ_ROLES } from "@/lib/auth/permissions";
import { formatDate, formatDateTime, formatMoney, todayJakarta } from "@/lib/format";
import { CHARGE_BEARERS, labelOf, PAYMENT_METHODS, PAYMENT_STATE, PAYMENT_STATUS } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { attachPaymentProof, cancelInvoice, recordPayment, voidPayment } from "../actions";

export async function generateMetadata({ params }: PageProps<"/invoices/[id]">): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("invoices").select("vendor_invoice_number, vendors(name)").eq("id", id).maybeSingle();
  return { title: data ? `Invoice ${data.vendor_invoice_number} · ${data.vendors?.name ?? ""}` : "Invoice" };
}

export default async function InvoicePage({ params }: PageProps<"/invoices/[id]">) {
  const user = await requireRole(COMMERCIAL_READ_ROLES);
  const { id } = await params;
  const supabase = await createClient();
  const { data: inv } = await supabase
    .from("invoices")
    .select("*, vendors(name), companies(id, code, legal_name), purchase_orders(id, po_number), shipments(id, shipment_number), creator:profiles!invoices_created_by_fkey(full_name)")
    .eq("id", id)
    .maybeSingle();
  if (!inv) notFound();
  const [{ data: balance }, { data: payments }, { data: companies }] = await Promise.all([
    supabase.from("invoice_balances").select("*").eq("invoice_id", id).maybeSingle(),
    supabase
      .from("payments")
      .select("*, payer:companies!payments_payer_company_id_fkey(code), recorder:profiles!payments_created_by_fkey(full_name), voider:profiles!payments_voided_by_fkey(full_name)")
      .eq("invoice_id", id)
      .order("payment_date"),
    supabase.from("companies").select("id, code, legal_name").eq("is_active", true).order("code"),
  ]);
  const { data: proofs } = await supabase
    .from("documents")
    .select("id, file_name, mime_type, payment_id")
    .in("payment_id", (payments ?? []).map((p) => p.id))
    .eq("status", "active")
    .is("url", null); // a link is not proof of payment
  const proofsOf = (paymentId: string) => (proofs ?? []).filter((d) => d.payment_id === paymentId);
  const isProcurement = user.roles.includes("procurement");
  const open = inv.status === "recorded";
  const outstanding = Number(balance?.outstanding_amount ?? 0);
  const money = (v: number | null | undefined) => formatMoney(v, inv.currency_code);
  const path = `/invoices/${id}`;

  return (
    <>
      {inv.purchase_orders && (
        <BackLink href={`/purchase-orders/${inv.purchase_orders.id}`}>PO {inv.purchase_orders.po_number}</BackLink>
      )}
      {inv.shipments && (
        <BackLink href={`/shipments/${inv.shipments.id}`}>Shipment {inv.shipments.shipment_number}</BackLink>
      )}
      <PageHeader
        title={`Invoice ${inv.vendor_invoice_number} · ${inv.vendors?.name}`}
        description={`${inv.invoice_type === "down_payment" ? "Down-payment invoice" : inv.shipments ? "Forwarder invoice" : "Invoice"} dated ${formatDate(inv.invoice_date)}${inv.due_date ? `, due ${formatDate(inv.due_date)}` : ""} · billed to ${inv.companies?.code} · recorded by ${inv.creator?.full_name ?? "—"}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {balance?.is_overdue && <StatusBadge tone="danger">Overdue</StatusBadge>}
            {balance?.payment_state && <Status map={PAYMENT_STATE} value={balance.payment_state} />}
            {isProcurement && open && !(payments ?? []).some((p) => p.status === "posted") && (
              <ConfirmAction
                trigger="Cancel…"
                title={`Cancel invoice ${inv.vendor_invoice_number}?`}
                consequence="For a wrong record: cancel it, then record it again. The invoice number becomes free again."
                confirmLabel="Cancel invoice"
                action={cancelInvoice.bind(null, id)}
              >
                <Input name="reason" placeholder="Reason" aria-label="Reason for cancelling" required />
              </ConfirmAction>
            )}
          </div>
        }
      />
      {inv.status === "cancelled" && <p className="mb-6 text-sm text-tone-danger-fg">Cancelled: {inv.status_reason}</p>}

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 content-start gap-10">
          <Section title="Amounts">
              <dl className="grid max-w-md gap-1 text-sm">
                <Row label="Subtotal" value={money(inv.subtotal)} />
                <Row label="Tax (VAT)" value={money(inv.tax_amount)} />
                <Row label="Other charges" value={money(inv.other_charges)} />
                <Row label="Total" value={money(inv.total_amount)} strong />
                <Row label="Withholding tax" value={`− ${money(inv.withholding_tax_amount)}`} />
                <Row label="Down payment deducted" value={`− ${money(inv.down_payment_deducted)}`} />
                <Row label="Payable" value={money(inv.payable_amount)} strong />
                <Row label="Paid" value={money(balance?.paid_amount)} />
                <Row label="Outstanding" value={money(balance?.outstanding_amount)} strong />
              </dl>
              {inv.notes && <p className="mt-4 whitespace-pre-line text-sm text-muted-foreground">{inv.notes}</p>}
            </Section>

          <Section title="Payments" count={(payments ?? []).length}><div className="grid gap-4 text-sm">
              {(payments ?? []).length === 0 && <p className="text-muted-foreground">No payments yet.</p>}
              {(payments ?? []).map((p) => (
                <div key={p.id} className={`grid gap-2 border-l-2 py-1 pl-3 ${p.status === "voided" ? "text-muted-foreground" : ""}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`tabular font-medium ${p.status === "voided" ? "line-through" : ""}`}>
                      {formatMoney(p.amount, p.currency_code)} on {formatDate(p.payment_date)}
                    </span>
                    <Status map={PAYMENT_STATUS} value={p.status} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {labelOf(PAYMENT_METHODS, p.payment_method)} · paid by {p.payer?.code}
                    {p.payment_reference && ` · ref. ${p.payment_reference}`}
                    {p.charge_bearer && ` · charges ${p.charge_bearer}`}
                    {p.exchange_rate_to_base && ` · rate ${p.exchange_rate_to_base} on ${formatDate(p.exchange_rate_date)}`}
                    {` · recorded by ${p.recorder?.full_name} ${formatDateTime(p.created_at)}`}
                  </p>
                  {p.remittance_info && <p className="text-xs">Remittance: {p.remittance_info}</p>}
                  {p.status === "voided" && <p className="text-xs">Voided by {p.voider?.full_name} {formatDateTime(p.voided_at)}: {p.void_reason}</p>}
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {proofsOf(p.id).map((d) => (
                      <DocumentLink key={d.id} id={d.id} fileName={d.file_name} mimeType={d.mime_type ?? ""} className="text-primary hover:underline" />
                    ))}
                    {p.status === "posted" && proofsOf(p.id).length === 0 && <StatusBadge tone="warning">No proof attached</StatusBadge>}
                  </div>
                  {isProcurement && p.status === "posted" && (
                    <div className="flex flex-wrap gap-4">
                      {proofsOf(p.id).length === 0 && (
                        <ActionForm action={attachPaymentProof.bind(null, id, p.id)} submitLabel="Attach proof" submitVariant="outline" className="flex flex-wrap items-center gap-2">
                          <Input type="file" name="file" required accept=".pdf,.jpg,.jpeg,.png" aria-label="Payment proof" className="w-64" />
                        </ActionForm>
                      )}
                      <ConfirmAction
                        size="sm"
                        trigger="Void…"
                        title={`Void the payment of ${formatMoney(p.amount, p.currency_code)}?`}
                        consequence="It stays in the record, struck through, and no longer counts towards what is paid. The invoice becomes payable again."
                        confirmLabel="Void payment"
                        action={voidPayment.bind(null, id, p.id)}
                      >
                        <Input name="reason" placeholder="Reason" aria-label="Reason for voiding" required />
                      </ConfirmAction>
                    </div>
                  )}
                </div>
              ))}
            </div></Section>
          <DocumentsPanel parentType="invoice" parentId={id} pagePath={path} canAttach={isProcurement && open} />
        </div>

        <aside className="grid min-w-0 content-start gap-10">
          {isProcurement && open && outstanding > 0 && (
            <Section title="Record payment">
                <ActionForm action={recordPayment.bind(null, id)} submitLabel="Record payment" submitIcon={<ACTION_ICONS.payment />} resetOnSuccess className="grid gap-3 text-sm">
                  <Field label="Amount" name="amount" type="number" min={0.01} max={outstanding} step="0.01" defaultValue={outstanding} required hint={`Up to ${money(outstanding)} outstanding.`} />
                  <Field label="Payment date" name="payment_date" type="date" max={todayJakarta()} defaultValue={todayJakarta()} required />
                  <SelectField label="Method" name="payment_method" options={PAYMENT_METHODS} defaultValue="bank_transfer" />
                  <SelectField
                    label="Paid by"
                    name="payer_company_id"
                    options={(companies ?? []).map((c) => ({ value: c.id, label: `${c.code} · ${c.legal_name}` }))}
                    defaultValue={inv.companies?.id}
                  />
                  <Field label="Bank or SWIFT reference" name="payment_reference" />
                  <Field label="Remittance text" name="remittance_info" hint="Often the vendor's order number." />
                  <SelectField label="Bank charges" name="charge_bearer" options={CHARGE_BEARERS} placeholder="Not stated" />
                  {inv.currency_code !== "IDR" && (
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Rate to IDR" name="exchange_rate_to_base" type="number" min={0} step="any" hint="Optional (D-14)." />
                      <Field label="Rate date" name="exchange_rate_date" type="date" />
                    </div>
                  )}
                  <div className="grid gap-1.5">
                    <Label htmlFor="payment-proof">Proof of payment</Label>
                    <Input id="payment-proof" type="file" name="file" accept=".pdf,.jpg,.jpeg,.png" />
                  </div>
                  <TextAreaField label="Notes" name="notes" />
                </ActionForm>
              </Section>
          )}
          <AuditHistory tables={["invoices", "payments"]} recordId={id} />
        </aside>
      </div>
    </>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? "border-t pt-1 font-semibold" : ""}`}>
      <dt className={strong ? undefined : "text-muted-foreground"}>{label}</dt>
      <dd className="tabular">{value}</dd>
    </div>
  );
}
