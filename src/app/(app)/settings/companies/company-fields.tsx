import type { ReactNode } from "react";
import { CountryField } from "@/components/country-field";
import { Field, TextAreaField } from "@/components/form-fields";

type Company = { legal_name: string; country_code: string; tax_id: string | null; address: string | null };

/** The company's fields in a two-column grid; `children` come first (the code, on the add form). */
export function CompanyFields({ value, children }: { value?: Company; children?: ReactNode }) {
  return (
    <div className="grid items-start gap-4 sm:grid-cols-2">
      {children}
      <Field label="Legal name" name="legal_name" defaultValue={value?.legal_name} required maxLength={200} placeholder="PT … / … Pte. Ltd." className={children ? undefined : "sm:col-span-2"} />
      <CountryField defaultValue={value?.country_code} required />
      <Field label="Tax ID (NPWP or equivalent)" name="tax_id" defaultValue={value?.tax_id ?? ""} maxLength={50} />
      <TextAreaField label="Address" name="address" defaultValue={value?.address ?? ""} maxLength={500} className="sm:col-span-2" />
    </div>
  );
}
