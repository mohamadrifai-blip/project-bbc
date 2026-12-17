import { Field, SelectField, TextAreaField, type Option } from "@/components/form-fields";
import { NDA_DIRECTIONS, NDA_STATUS, NDA_TYPES, toOptions } from "@/lib/status";
import type { Database } from "@/lib/supabase/database.types";
import type { createClient } from "@/lib/supabase/server";

type Nda = Database["public"]["Tables"]["ndas"]["Row"];

/** One form for a new and an existing NDA; the status moves along as Legal works on it. */
export function NdaFields({ value, defaultOwner, companies, vendors, people, projects }: {
  value?: Nda; defaultOwner?: string; companies: Option[]; vendors: Option[]; people: Option[]; projects: Option[];
}) {
  const v = (k: keyof Nda) => (value?.[k] ?? "") as string | number;
  return (
    <div className="grid gap-6">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-sm font-medium">Parties</legend>
        <SelectField label="Direction" name="direction" options={NDA_DIRECTIONS} defaultValue={v("direction") || "incoming"} required />
        <SelectField label="Type" name="nda_type" options={NDA_TYPES} defaultValue={v("nda_type") || "mutual"} required />
        <SelectField label="Our company" name="company_id" options={companies} defaultValue={v("company_id") || (companies.length === 1 ? companies[0].value : "")}
          placeholder="Choose" required />
        <Field label="Other party" name="counterparty_name" defaultValue={v("counterparty_name")} required maxLength={200}
          hint="Company or person signing with us." />
        <SelectField label="Vendor record" name="vendor_id" options={vendors} defaultValue={v("vendor_id")} placeholder="None" />
        <Field label="Their contact" name="counterparty_contact" defaultValue={v("counterparty_contact")} maxLength={300} placeholder="Name, email" />
        <TextAreaField label="Purpose" name="purpose" defaultValue={v("purpose")} rows={2} required maxLength={2000} className="sm:col-span-2"
          placeholder="What will be shared, and why" />
        <SelectField label="Project" name="project_id" options={projects} defaultValue={v("project_id")} placeholder="None" />
        <SelectField label="Requested by" name="requested_by" options={people} defaultValue={v("requested_by")} placeholder="None" />
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-sm font-medium">Status and dates</legend>
        <SelectField label="Status" name="status" options={toOptions(NDA_STATUS)} defaultValue={v("status") || "draft"} required />
        <SelectField label="Legal owner (gets reminders)" name="owner_id" options={people} defaultValue={v("owner_id") || defaultOwner} placeholder="None" />
        <Field label="Signed on" name="signed_date" type="date" defaultValue={v("signed_date")} hint="Needed once signed." />
        <Field label="Effective from" name="effective_date" type="date" defaultValue={v("effective_date")} />
        <Field label="Expires on" name="expiry_date" type="date" defaultValue={v("expiry_date")} hint="Empty if it has no end date." />
        <Field label="Confidentiality survives (months)" name="confidentiality_months" type="number" min={1} step={1}
          defaultValue={v("confidentiality_months")} hint="After expiry or termination." />
        <Field label="Terminated on" name="termination_date" type="date" defaultValue={v("termination_date")} hint="Only for status Terminated." />
        <Field label="Governing law" name="governing_law" defaultValue={v("governing_law")} maxLength={200} placeholder="Indonesia" />
        <Field label="Our signatory" name="our_signatory" defaultValue={v("our_signatory")} maxLength={200} />
        <Field label="Their signatory" name="counterparty_signatory" defaultValue={v("counterparty_signatory")} maxLength={200} />
        <TextAreaField label="Notes" name="notes" defaultValue={v("notes")} rows={3} className="sm:col-span-2" />
      </fieldset>
    </div>
  );
}

export async function ndaOptions(supabase: Awaited<ReturnType<typeof createClient>>) {
  const [{ data: companies }, { data: vendors }, { data: people }, { data: projects }] = await Promise.all([
    supabase.from("companies").select("id, code, legal_name").eq("is_active", true).order("code"),
    supabase.from("vendors").select("id, name").order("name"),
    supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name"),
    supabase.from("projects").select("id, project_code, name").order("project_code"),
  ]);
  return {
    companies: (companies ?? []).map((c) => ({ value: c.id, label: `${c.code} · ${c.legal_name}` })),
    vendors: (vendors ?? []).map((v) => ({ value: v.id, label: v.name })),
    people: (people ?? []).map((p) => ({ value: p.id, label: p.full_name })),
    projects: (projects ?? []).map((p) => ({ value: p.id, label: `${p.project_code} · ${p.name}` })),
  };
}
