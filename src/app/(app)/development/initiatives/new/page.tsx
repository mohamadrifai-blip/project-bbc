import { ActionForm } from "@/components/action-form";
import { BackLink } from "@/components/back-link";
import { SelectField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/current-user";
import { CAN } from "@/lib/auth/permissions";
import { DEV_TYPES } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { createInitiative } from "../../actions";
import { CheckField, formOptions, InitiativeDetailsFields, VendorFields } from "../../fields";

export const metadata = { title: "New initiative" };

export default async function NewInitiativePage() {
  const user = await requireRole(CAN.createInitiatives);
  const supabase = await createClient();
  const [options, { data: vendors }, { data: projects }, { data: requirements }, { data: templates }, { data: contacts }] = await Promise.all([
    formOptions(supabase),
    supabase.from("vendors").select("id, name").eq("status", "active").order("name"),
    supabase.from("projects").select("id, project_code, name").in("status", ["planned", "active", "on_hold"]).order("project_code"),
    supabase.from("requirements").select("id, requirement_code, title").not("status", "in", "(cancelled,rejected,completed)").order("created_at", { ascending: false }).limit(200),
    supabase.from("milestone_templates").select("development_type, title").order("sort_order"),
    supabase.from("vendor_contacts").select("id, name, vendors!inner(name, status)").eq("vendors.status", "active").order("name"),
  ]);
  // The creator is an owner by default, in the field that matches their role.
  const field = user.roles.includes("project") ? "project_owner_id" : user.roles.includes("rnd") ? "rnd_owner_id" : "technical_pic_id";
  return (
    <>
      <BackLink href="/development/initiatives">Initiatives</BackLink>
      <PageHeader title="New initiative" description="Start with what it is for and who owns it. Milestones, criteria and sessions are added on its pages." />
      <div className="max-w-3xl">
        <ActionForm action={createInitiative} submitLabel="Create initiative" className="grid gap-8">
          <SelectField label="Development type" name="development_type" options={DEV_TYPES} defaultValue="vendor_poc" required />
          <InitiativeDetailsFields people={options.people} categories={options.categories} departments={options.departments} defaultOwner={{ field, id: user.id }} />

          <fieldset className="grid gap-4 sm:grid-cols-3">
            <legend className="mb-1 text-sm font-medium">Vendor</legend>
            <p className="text-xs text-muted-foreground sm:col-span-3">For vendor-assisted, POC and joint work. Procurement can add more vendors later.</p>
            <VendorFields vendors={(vendors ?? []).map((v) => ({ value: v.id, label: v.name }))} contacts={(contacts ?? []).map((c) => ({ value: c.id, label: `${c.name} · ${c.vendors.name}` }))} />
          </fieldset>

          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-sm font-medium">Links</legend>
            <MultiSelect label="Projects" name="project_ids" options={(projects ?? []).map((p) => ({ value: p.id, label: `${p.project_code} · ${p.name}` }))} />
            <MultiSelect label="Requirements" name="requirement_ids" options={(requirements ?? []).map((r) => ({ value: r.id, label: `${r.requirement_code ?? "Draft"} · ${r.title}` }))} />
          </fieldset>

          <fieldset className="grid gap-3">
            <legend className="mb-3 text-sm font-medium">Plan</legend>
            <CheckField name="use_template" label="Start from the milestone template for this type" defaultChecked
              hint="Creates the usual milestones with you as owner; set their dates on the Timeline." />
            <details className="text-sm">
              <summary className="cursor-pointer text-muted-foreground">What each template creates</summary>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {DEV_TYPES.map((t) => (
                  <div key={t.value}>
                    <p className="font-medium">{t.label}</p>
                    <ol className="list-decimal pl-5 text-muted-foreground">
                      {(templates ?? []).filter((m) => m.development_type === t.value).map((m) => <li key={m.title}>{m.title}</li>)}
                    </ol>
                  </div>
                ))}
              </div>
            </details>
          </fieldset>
        </ActionForm>
      </div>
    </>
  );
}

/** A native multiple select: keyboard and screen-reader behaviour for free, no new component. */
function MultiSelect({ label, name, options }: { label: string; name: string; options: { value: string; label: string }[] }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={name} className="text-sm font-medium">{label}</label>
      <select id={name} name={name} multiple size={Math.min(6, Math.max(3, options.length))}
        className="w-full rounded-md border border-input bg-transparent px-2 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <p className="text-xs text-muted-foreground">{options.length ? "Ctrl or ⌘ to choose more than one." : "None to choose from."}</p>
    </div>
  );
}
