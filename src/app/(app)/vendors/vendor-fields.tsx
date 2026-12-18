import { CountryField } from "@/components/country-field";
import { Field, SelectField, TextAreaField } from "@/components/form-fields";
import { Checkbox } from "@/components/ui/checkbox";
import { VENDOR_TYPES } from "@/lib/status";

type Vendor = {
  name: string; legal_name: string | null; vendor_type: string; country_code: string | null; address: string | null;
  website: string | null; email: string | null; phone: string | null; tax_id: string | null; payment_terms: string | null;
  default_currency_code: string | null; notes: string | null;
};

/** Who the vendor is. Rendered into a two-column grid by the caller. */
export function VendorIdentityFields({ value }: { value?: Vendor }) {
  return (
    <>
      <Field label="Name" name="name" defaultValue={value?.name} required maxLength={200} />
      <Field label="Legal name" name="legal_name" defaultValue={value?.legal_name ?? ""} maxLength={200} />
      <SelectField label="Type" name="vendor_type" defaultValue={value?.vendor_type ?? "principal"} options={VENDOR_TYPES} />
    </>
  );
}

/** Where and how to reach the vendor. Rendered into a two-column grid by the caller. */
export function VendorContactFields({ value }: { value?: Vendor }) {
  return (
    <>
      <CountryField defaultValue={value?.country_code} />
      <Field label="Email" name="email" type="email" defaultValue={value?.email ?? ""} />
      <Field label="Phone" name="phone" defaultValue={value?.phone ?? ""} maxLength={50} />
      <Field label="Website" name="website" defaultValue={value?.website ?? ""} maxLength={200} />
      <TextAreaField label="Address" name="address" defaultValue={value?.address ?? ""} maxLength={500} className="sm:col-span-2" />
    </>
  );
}

/** Tax and payment defaults. Rendered into a two-column grid by the caller. */
export function VendorTermsFields({ value, currencies }: { value?: Vendor; currencies: string[] }) {
  return (
    <>
      <Field label="Tax ID" name="tax_id" defaultValue={value?.tax_id ?? ""} maxLength={50} hint="Optional. Must be unique." />
      <Field label="Payment terms" name="payment_terms" defaultValue={value?.payment_terms ?? ""} maxLength={200} placeholder="T/T in advance" />
      <SelectField label="Default currency" name="default_currency_code" defaultValue={value?.default_currency_code ?? ""} options={currencies.map((c) => ({ value: c, label: c }))} placeholder="None" />
    </>
  );
}

export function VendorNotesField({ value }: { value?: Vendor }) {
  return <TextAreaField label="Notes" name="notes" defaultValue={value?.notes ?? ""} maxLength={2000} className="sm:col-span-2" />;
}

/** All vendor fields in one grid, for the Edit dialog. The New vendor page lays the same groups out in sections. */
export function VendorFields({ value, currencies, disabled }: { value?: Vendor; currencies: string[]; disabled?: boolean }) {
  return (
    <fieldset disabled={disabled} className="grid items-start gap-4 sm:grid-cols-2">
      <VendorIdentityFields value={value} />
      <VendorContactFields value={value} />
      <VendorTermsFields value={value} currencies={currencies} />
      <VendorNotesField value={value} />
    </fieldset>
  );
}

/** The categories a vendor supplies, from the managed category list (Settings → Lists). */
export function CategoryChecks({ categories, selected = [], hideLabel }: { categories: { id: string; name: string }[]; selected?: string[]; hideLabel?: boolean }) {
  return (
    <fieldset className="grid gap-2 sm:col-span-2">
      <legend className={hideLabel ? "sr-only" : "mb-2 text-sm font-medium"}>Categories supplied</legend>
      {categories.length === 0 ? (
        <p className="text-sm text-muted-foreground">No categories yet. An admin can add them under Settings → Lists.</p>
      ) : (
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {categories.map((c) => (
            <label key={c.id} className="flex items-center gap-2 text-sm">
              <Checkbox name="category_ids" value={c.id} defaultChecked={selected.includes(c.id)} /> {c.name}
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}
