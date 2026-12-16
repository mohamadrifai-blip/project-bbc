import { Field, SelectField, TextAreaField, type Option } from "@/components/form-fields";
import { INCOTERMS } from "@/lib/status";

type Header = {
  rfq_id: string | null; vendor_quotation_number: string | null; quotation_date: string; valid_until: string | null;
  currency_code: string; discount_amount: number; tax_amount: number; shipping_amount: number; other_costs: number;
  stated_total_amount: number | null; payment_terms: string | null; delivery_lead_time: string | null;
  lead_time_days: number | null; warranty_terms: string | null; incoterm: string | null; incoterm_place: string | null;
  vendor_sales_reference: string | null; commercial_notes: string | null;
};

/** Header of a quotation as the vendor wrote it: original currency and terms are kept (PRD M3). */
export function QuotationFields({
  value,
  currencies,
  rfqs,
  today,
  disabled,
}: {
  value?: Header;
  currencies: string[];
  rfqs: Option[];
  today: string;
  disabled?: boolean;
}) {
  return (
    <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-3">
      <Field label="Vendor's quotation no." name="vendor_quotation_number" defaultValue={value?.vendor_quotation_number ?? ""} maxLength={100} />
      <Field label="Quotation date" name="quotation_date" type="date" defaultValue={value?.quotation_date ?? today} required />
      <Field label="Valid until" name="valid_until" type="date" defaultValue={value?.valid_until ?? ""} />
      <SelectField label="Currency" name="currency_code" defaultValue={value?.currency_code ?? ""} options={currencies.map((c) => ({ value: c, label: c }))} placeholder="Choose" required />
      <SelectField label="RFQ" name="rfq_id" defaultValue={value?.rfq_id ?? ""} options={rfqs} placeholder="No RFQ" />
      <Field label="Vendor reference" name="vendor_sales_reference" defaultValue={value?.vendor_sales_reference ?? ""} maxLength={100} hint="Proforma, S/C or customer no." />
      <Field label="Discount (whole quote)" name="discount_amount" type="number" min={0} step="0.01" defaultValue={value?.discount_amount ?? 0} />
      <Field label="Tax" name="tax_amount" type="number" min={0} step="0.01" defaultValue={value?.tax_amount ?? 0} />
      <Field label="Shipping" name="shipping_amount" type="number" min={0} step="0.01" defaultValue={value?.shipping_amount ?? 0} />
      <Field label="Other costs" name="other_costs" type="number" min={0} step="0.01" defaultValue={value?.other_costs ?? 0} />
      <Field label="Total printed on the quote" name="stated_total_amount" type="number" min={0} step="0.01" defaultValue={value?.stated_total_amount ?? ""} hint="Checked against the computed total" />
      <div />
      <SelectField label="Incoterm" name="incoterm" defaultValue={value?.incoterm ?? ""} options={INCOTERMS} placeholder="Not stated" />
      <Field label="Incoterm place" name="incoterm_place" defaultValue={value?.incoterm_place ?? ""} maxLength={100} placeholder="Taiwan" />
      <div />
      <Field label="Lead time (as written)" name="delivery_lead_time" defaultValue={value?.delivery_lead_time ?? ""} maxLength={200} placeholder="4–6 weeks after PO" />
      <Field label="Lead time in days" name="lead_time_days" type="number" min={0} step={1} defaultValue={value?.lead_time_days ?? ""} hint="For sorting" />
      <div />
      <TextAreaField label="Payment terms" name="payment_terms" defaultValue={value?.payment_terms ?? ""} maxLength={500} />
      <TextAreaField label="Warranty" name="warranty_terms" defaultValue={value?.warranty_terms ?? ""} maxLength={500} />
      <TextAreaField label="Notes" name="commercial_notes" defaultValue={value?.commercial_notes ?? ""} maxLength={2000} />
    </fieldset>
  );
}

export function rfqOptions(rfqs: { id: string; rfq_number: string | null; vendors: { name: string } | null }[]): Option[] {
  return rfqs.filter((r) => r.rfq_number).map((r) => ({ value: r.id, label: `${r.rfq_number} · ${r.vendors?.name ?? ""}` }));
}
