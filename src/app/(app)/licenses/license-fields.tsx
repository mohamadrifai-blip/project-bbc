import { Field, SelectField, TextAreaField, type Option } from "@/components/form-fields";
import { LICENSE_STATUS, LICENSE_TYPES, toOptions } from "@/lib/status";
import type { Database } from "@/lib/supabase/database.types";
import type { createClient } from "@/lib/supabase/server";

type License = Database["public"]["Tables"]["licenses"]["Row"];

/**
 * License details (DATABASE_SCHEMA §3.11). On an existing license the type and the expiry are fixed:
 * the expiry changes only by renewal.
 */
export function LicenseFields({ value, products, vendors, owners, projects }: {
  value?: License; products?: Option[]; vendors: Option[]; owners: Option[]; projects: Option[];
}) {
  const v = (k: keyof License) => (value?.[k] ?? "") as string | number;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {products && <SelectField label="Product" name="product_id" options={products} placeholder="Choose a license product" required className="sm:col-span-2" />}
      <SelectField label="Type" name="license_type" options={LICENSE_TYPES} defaultValue={v("license_type") || "subscription"} required
        disabled={!!value} />
      <SelectField label="Status" name="status" options={toOptions(LICENSE_STATUS)} defaultValue={v("status") || "active"} required />
      <Field label="Reference" name="license_reference" defaultValue={v("license_reference")} maxLength={200} hint="Contract or subscription ID. Not a secret." />
      <Field label="Seats" name="quantity_seats" type="number" min={1} step={1} defaultValue={v("quantity_seats")} />
      <Field label="Start date" name="start_date" type="date" defaultValue={v("start_date")} />
      {!value ? (
        <Field label="Expiry date" name="expiry_date" type="date" defaultValue={v("expiry_date")} hint="Leave empty for a perpetual license." />
      ) : (
        <Field label="Expiry date" name="expiry_display" type="date" defaultValue={v("expiry_date")} disabled
          hint={value.license_type === "perpetual" ? "Perpetual: no expiry." : "Changed by renewal."} />
      )}
      <SelectField label="Vendor" name="vendor_id" options={vendors} defaultValue={v("vendor_id")} placeholder="None" />
      <SelectField label="Owner (gets reminders)" name="owner_id" options={owners} defaultValue={v("owner_id")} placeholder="None" />
      <SelectField label="Project" name="project_id" options={projects} defaultValue={v("project_id")} placeholder="Internal" />
      <Field label="Client reference" name="client_reference" defaultValue={v("client_reference")} maxLength={200} />
      <Field label="Renewal period (months)" name="renewal_period_months" type="number" min={1} step={1} defaultValue={v("renewal_period_months")} />
      <Field label="Credential location" name="credential_reference" defaultValue={v("credential_reference")} maxLength={500}
        hint="Optional pointer to a password manager entry. Stored secrets go under Credentials." />
      <TextAreaField label="Renewal terms" name="renewal_terms" defaultValue={v("renewal_terms")} rows={2} className="sm:col-span-2" />
      <TextAreaField label="Notes" name="notes" defaultValue={v("notes")} rows={2} className="sm:col-span-2" />
    </div>
  );
}

export async function licenseOptions(supabase: Awaited<ReturnType<typeof createClient>>) {
  const [{ data: products }, { data: vendors }, { data: owners }, { data: projects }] = await Promise.all([
    supabase.from("products").select("id, name, sku").eq("tracking_type", "license").eq("is_active", true).order("name"),
    supabase.from("vendors").select("id, name").neq("status", "blocked").order("name"),
    supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name"),
    supabase.from("projects").select("id, project_code, name").order("project_code"),
  ]);
  return {
    products: (products ?? []).map((p) => ({ value: p.id, label: p.sku ? `${p.name} · ${p.sku}` : p.name })),
    vendors: (vendors ?? []).map((v) => ({ value: v.id, label: v.name })),
    owners: (owners ?? []).map((o) => ({ value: o.id, label: o.full_name })),
    projects: (projects ?? []).map((p) => ({ value: p.id, label: `${p.project_code} · ${p.name}` })),
  };
}
