import { Field, SelectField, TextAreaField } from "@/components/form-fields";
import { VENDOR_TYPES } from "@/lib/status";

type Vendor = {
  name: string; legal_name: string | null; vendor_type: string; country_code: string | null; address: string | null;
  website: string | null; email: string | null; phone: string | null; tax_id: string | null; payment_terms: string | null;
  default_currency_code: string | null; notes: string | null;
};

export function VendorFields({ value, currencies, disabled }: { value?: Vendor; currencies: string[]; disabled?: boolean }) {
  return (
    <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-2">
      <Field label="Name" name="name" defaultValue={value?.name} required maxLength={200} />
      <Field label="Legal name" name="legal_name" defaultValue={value?.legal_name ?? ""} maxLength={200} />
      <SelectField label="Type" name="vendor_type" defaultValue={value?.vendor_type ?? "principal"} options={VENDOR_TYPES} />
      <Field label="Country code" name="country_code" defaultValue={value?.country_code ?? ""} maxLength={2} placeholder="TW" className="uppercase" />
      <Field label="Email" name="email" type="email" defaultValue={value?.email ?? ""} />
      <Field label="Phone" name="phone" defaultValue={value?.phone ?? ""} maxLength={50} />
      <Field label="Website" name="website" defaultValue={value?.website ?? ""} maxLength={200} />
      <Field label="Tax ID" name="tax_id" defaultValue={value?.tax_id ?? ""} maxLength={50} hint="Optional. Must be unique." />
      <Field label="Payment terms" name="payment_terms" defaultValue={value?.payment_terms ?? ""} maxLength={200} placeholder="T/T in advance" />
      <SelectField label="Default currency" name="default_currency_code" defaultValue={value?.default_currency_code ?? ""} options={currencies.map((c) => ({ value: c, label: c }))} placeholder="None" />
      <TextAreaField label="Address" name="address" defaultValue={value?.address ?? ""} maxLength={500} className="sm:col-span-2" />
      <TextAreaField label="Notes" name="notes" defaultValue={value?.notes ?? ""} maxLength={2000} className="sm:col-span-2" />
    </fieldset>
  );
}
