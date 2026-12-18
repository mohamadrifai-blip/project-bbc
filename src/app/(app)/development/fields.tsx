import { Field, SelectField, TextAreaField, type Option } from "@/components/form-fields";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { toJakartaInput } from "@/lib/format";
import {
  DEV_LOG_TYPES,
  DEV_TYPES,
  ISSUE_CATEGORIES,
  ISSUE_KINDS,
  LIKELIHOOD,
  PRIORITY,
  RESPONSIBLE_PARTIES,
  SESSION_TYPES,
  SEVERITY,
  toOptions,
  VENDOR_ROLES,
} from "@/lib/status";
import type { createClient } from "@/lib/supabase/server";

/*
 * The fields of every Technology Development form. Field order follows 03_COMPONENT_SPECIFICATION.md §6.
 * Plain server components, passed into ActionForm, FormPanel or ActionsMenu.
 */

export function CheckField({ name, label, hint, defaultChecked }: { name: string; label: string; hint?: string; defaultChecked?: boolean }) {
  return (
    <div className="flex items-start gap-2.5">
      <Checkbox id={name} name={name} defaultChecked={defaultChecked} className="mt-0.5" />
      <div className="grid gap-0.5">
        <Label htmlFor={name}>{label}</Label>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );
}

export type DetailsValue = {
  title: string;
  business_objective: string;
  description: string | null;
  technology_category_id: string | null;
  department_id: string | null;
  priority: string;
  project_owner_id: string | null;
  rnd_owner_id: string | null;
  technical_pic_id: string | null;
  start_date: string | null;
  target_completion_date: string | null;
  is_restricted: boolean;
};

export function InitiativeDetailsFields({ value, people, categories, departments, defaultOwner }: {
  value?: DetailsValue;
  people: Option[];
  categories: Option[];
  departments: Option[];
  defaultOwner?: { field: "project_owner_id" | "rnd_owner_id" | "technical_pic_id"; id: string };
}) {
  const owner = (f: "project_owner_id" | "rnd_owner_id" | "technical_pic_id") => value?.[f] ?? (defaultOwner?.field === f ? defaultOwner.id : "");
  return (
    <>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-sm font-medium">Basics</legend>
        <Field label="Name" name="title" defaultValue={value?.title} required maxLength={200} className="sm:col-span-2" />
        <TextAreaField label="Business objective" name="business_objective" defaultValue={value?.business_objective} rows={2} required maxLength={2000}
          className="sm:col-span-2" placeholder="Why this initiative exists, in one or two sentences" />
        <SelectField label="Technology category" name="technology_category_id" options={categories} defaultValue={value?.technology_category_id ?? ""}
          placeholder={categories.length ? "None" : "None (Admin adds categories under Settings → Lists)"} />
        <SelectField label="Priority" name="priority" options={toOptions(PRIORITY)} defaultValue={value?.priority ?? "normal"} />
        <SelectField label="Department" name="department_id" options={departments} defaultValue={value?.department_id ?? ""} placeholder="None" />
        <TextAreaField label="Description" name="description" defaultValue={value?.description ?? ""} rows={3} className="sm:col-span-2" />
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-1 text-sm font-medium">People</legend>
        <p className="text-xs text-muted-foreground sm:col-span-3">Owners can edit the initiative and move it along; anyone added later as a member can work on it. At least one owner.</p>
        <SelectField label="Project owner" name="project_owner_id" options={people} defaultValue={owner("project_owner_id")} placeholder="None" />
        <SelectField label="R&D owner" name="rnd_owner_id" options={people} defaultValue={owner("rnd_owner_id")} placeholder="None" />
        <SelectField label="Technical PIC" name="technical_pic_id" options={people} defaultValue={owner("technical_pic_id")} placeholder="None" />
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-sm font-medium">Dates</legend>
        <Field label="Start date" name="start_date" type="date" defaultValue={value?.start_date ?? ""} />
        <Field label="Target completion" name="target_completion_date" type="date" defaultValue={value?.target_completion_date ?? ""} />
      </fieldset>
      <CheckField name="is_restricted" label="Restricted" defaultChecked={value?.is_restricted}
        hint="Only the team, management and admin will see this initiative, its files and its tasks." />
    </>
  );
}

export function DevTypeField() {
  return <SelectField label="Development type" name="development_type" options={DEV_TYPES} defaultValue="vendor_poc" required />;
}

export function VendorFields({ vendors, contacts, vendorLabel = "Vendor" }: { vendors: Option[]; contacts: Option[]; vendorLabel?: string }) {
  return (
    <>
      <SelectField label={vendorLabel} name="vendor_id" options={vendors} placeholder="Choose" />
      <SelectField label="Role" name="vendor_role" options={VENDOR_ROLES} defaultValue="poc_supplier" />
      <SelectField label="Their PIC" name="vendor_contact_id" options={contacts} placeholder="None" />
    </>
  );
}

export type MilestoneValue = {
  title: string;
  description: string | null;
  stage_code: string | null;
  owner_id: string;
  weight: number;
  evidence_required: boolean;
  planned_start: string | null;
  planned_end: string | null;
};

export function MilestoneFields({ value, people, stages, milestones, defaultOwner }: {
  value?: MilestoneValue;
  people: Option[];
  stages: Option[];
  milestones?: Option[];
  defaultOwner?: string;
}) {
  const datesLocked = !!value?.planned_end;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Milestone" name="title" defaultValue={value?.title} required maxLength={200} className="sm:col-span-2" />
      <SelectField label="Owner" name="owner_id" options={people} defaultValue={value?.owner_id ?? defaultOwner ?? ""} placeholder="Choose" required />
      <SelectField label="Stage" name="stage_code" options={stages} defaultValue={value?.stage_code ?? ""} placeholder="None" />
      {datesLocked ? (
        <p className="text-xs text-muted-foreground sm:col-span-2">Planned dates change through Re-plan, which keeps the baseline and asks for a reason.</p>
      ) : (
        <>
          <Field label="Planned start" name="planned_start" type="date" defaultValue={value?.planned_start ?? ""} />
          <Field label="Planned end" name="planned_end" type="date" defaultValue={value?.planned_end ?? ""} hint="The first planned end becomes the baseline." />
        </>
      )}
      <Field label="Weight" name="weight" type="number" min={0.01} step={0.01} defaultValue={value?.weight ?? 1} hint="Leave 1 unless some milestones count more." />
      {milestones && milestones.length > 0 && <SelectField label="Waits for" name="depends_on" options={milestones} placeholder="Nothing" />}
      <TextAreaField label="Description" name="description" defaultValue={value?.description ?? ""} rows={2} className="sm:col-span-2" />
      <div className="sm:col-span-2">
        <CheckField name="evidence_required" label="Needs evidence to be done" defaultChecked={value?.evidence_required}
          hint="A file linked to the milestone, or an evaluated session for it." />
      </div>
    </div>
  );
}

export function TaskFields({ people, milestones, contacts, defaultMilestone }: { people: Option[]; milestones: Option[]; contacts: Option[]; defaultMilestone?: string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="What needs doing" name="title" required maxLength={200} className="sm:col-span-2" />
      <SelectField label="Assigned to" name="assigned_to" options={people} placeholder="Choose" required />
      <SelectField label="Milestone" name="milestone_id" options={milestones} defaultValue={defaultMilestone ?? ""} placeholder="None" />
      <Field label="Start" name="start_date" type="date" />
      <Field label="Due" name="due_date" type="date" />
      <SelectField label="Priority" name="priority" options={toOptions(PRIORITY)} defaultValue="normal" />
      <SelectField label="Responsible" name="responsible_party" options={RESPONSIBLE_PARTIES} defaultValue="internal" />
      <SelectField label="Vendor contact" name="vendor_contact_id" options={contacts} placeholder="None (internal)" className="sm:col-span-2" />
      <p className="-mt-2 text-xs text-muted-foreground sm:col-span-2">
        Vendor tasks: the assignee follows up; the vendor contact is who answers for it outside the company.
      </p>
      <TextAreaField label="Details" name="description" rows={3} className="sm:col-span-2" />
    </div>
  );
}

export function LogFields({ milestones, tasks, canTeam }: { milestones: Option[]; tasks: Option[]; canTeam: boolean }) {
  const types = canTeam
    ? [...DEV_LOG_TYPES, { value: "meeting", label: "Meeting" }, { value: "note", label: "Note" }]
    : DEV_LOG_TYPES.filter((t) => t.value === "vendor_discussion");
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField label="Type" name="activity_type" options={types} defaultValue={types[0].value} />
      <Field label="When" name="occurred_at" type="datetime-local" defaultValue={toJakartaInput()} required />
      <Field label="Title" name="title" required maxLength={200} className="sm:col-span-2" placeholder="Firmware 2.3 tested on site" />
      <TextAreaField label="What happened" name="notes" rows={4} required className="sm:col-span-2" />
      <TextAreaField label="Decisions" name="decisions" rows={2} className="sm:col-span-2"
        placeholder="For a technical decision: what was decided and why. It locks 24 hours after it is recorded." />
      <SelectField label="Milestone" name="milestone_id" options={milestones} placeholder="None" />
      <SelectField label="Task" name="action_item_id" options={tasks} placeholder="None" />
    </div>
  );
}

export function SessionFields({ vendors, milestones }: { vendors: Option[]; milestones: Option[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField label="Type" name="session_type" options={SESSION_TYPES} defaultValue="poc" />
      <Field label="Date and time" name="occurred_at" type="datetime-local" required />
      <Field label="Title" name="title" required maxLength={200} className="sm:col-span-2" placeholder="POC round 2 with the vendor" />
      <SelectField label="Vendor" name="vendor_id" options={vendors} placeholder={vendors.length ? "None" : "None (add vendors to the initiative first)"} />
      <SelectField label="Milestone" name="milestone_id" options={milestones} placeholder="None" />
      <Field label="Place" name="location" maxLength={300} />
      <Field label="Meeting link" name="meeting_url" inputMode="url" placeholder="https://…" />
      <TextAreaField label="Objectives" name="objectives" rows={3} className="sm:col-span-2" />
    </div>
  );
}

export type CriterionValue = {
  title: string;
  criterion_group: string | null;
  requirement_text: string | null;
  expected_result: string;
  is_mandatory: boolean;
  weight: number;
};

export function CriterionFields({ value }: { value?: CriterionValue }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Criterion" name="title" defaultValue={value?.title} required maxLength={200} className="sm:col-span-2" placeholder="Reads 50 sensors at once" />
      <TextAreaField label="Requirement" name="requirement_text" defaultValue={value?.requirement_text ?? ""} rows={2} className="sm:col-span-2"
        placeholder="What the technology must do" />
      <TextAreaField label="Expected result" name="expected_result" defaultValue={value?.expected_result} rows={2} required className="sm:col-span-2"
        placeholder="All 50 report within 5 seconds" />
      <Field label="Group" name="criterion_group" defaultValue={value?.criterion_group ?? ""} maxLength={100} placeholder="Performance" />
      <Field label="Weight" name="weight" type="number" min={0.01} step={0.01} defaultValue={value?.weight ?? 1} />
      <div className="sm:col-span-2">
        <CheckField name="is_mandatory" label="Required for acceptance" defaultChecked={value?.is_mandatory ?? true} />
      </div>
    </div>
  );
}

export function IssueFields({ people, milestones, sessions, contacts, defaultOwner }: {
  people: Option[]; milestones: Option[]; sessions: Option[]; contacts: Option[]; defaultOwner?: string;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField label="Kind" name="kind" options={ISSUE_KINDS} defaultValue="issue" />
      <SelectField label="Category" name="category" options={ISSUE_CATEGORIES} defaultValue="technical" />
      <Field label="Title" name="title" required maxLength={200} className="sm:col-span-2" />
      <TextAreaField label="Description" name="description" rows={3} className="sm:col-span-2" />
      <SelectField label="Severity" name="severity" options={toOptions(SEVERITY)} defaultValue="medium" />
      <SelectField label="Likelihood (risks)" name="likelihood" options={LIKELIHOOD} placeholder="Not a risk" />
      <TextAreaField label="Impact" name="impact" rows={2} className="sm:col-span-2" />
      <SelectField label="Owner" name="owner_id" options={people} defaultValue={defaultOwner ?? ""} placeholder="Choose" required />
      <Field label="Target date" name="target_date" type="date" />
      <SelectField label="Responsible" name="responsible_party" options={RESPONSIBLE_PARTIES} defaultValue="internal" />
      <SelectField label="Vendor contact" name="vendor_contact_id" options={contacts} placeholder="None (internal)" />
      <SelectField label="Milestone" name="milestone_id" options={milestones} placeholder="None" />
      <SelectField label="Session" name="session_id" options={sessions} placeholder="None" />
      <TextAreaField label="Plan" name="plan" rows={2} className="sm:col-span-2" placeholder="Fix or mitigation plan" />
    </div>
  );
}

export function LoanFields({ vendors }: { vendors: Option[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Item" name="description" required maxLength={200} className="sm:col-span-2" placeholder="Edge gateway, test unit" />
      <SelectField label="From vendor" name="vendor_id" options={vendors} placeholder="None" />
      <Field label="Serial number" name="serial_number" maxLength={200} />
      <Field label="Quantity" name="quantity" type="number" min={1} step="any" defaultValue={1} />
      <Field label="Received on" name="received_on" type="date" required />
      <Field label="Due back" name="return_due" type="date" hint="The owners get a reminder a week before." />
      <TextAreaField label="Condition" name="condition_note" rows={2} className="sm:col-span-2" />
    </div>
  );
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Lists the initiative forms choose from. */
export async function formOptions(supabase: Supabase, initiativeId?: string) {
  const [{ data: people }, { data: categories }, { data: departments }, { data: stages }, milestones, contacts] = await Promise.all([
    supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name"),
    supabase.from("technology_categories").select("id, name").eq("is_active", true).order("name"),
    supabase.from("departments").select("id, name").eq("is_active", true).order("name"),
    supabase.from("dev_stages").select("code, name").eq("is_active", true).order("sort_order"),
    initiativeId
      ? supabase.from("milestones").select("id, title, sort_order").eq("initiative_id", initiativeId).order("sort_order")
      : Promise.resolve({ data: [] as { id: string; title: string; sort_order: number }[] }),
    initiativeId
      ? supabase.from("initiative_vendors").select("vendor_id, vendors(name, vendor_contacts(id, name))").eq("initiative_id", initiativeId).eq("status", "active")
      : Promise.resolve({ data: [] }),
  ]);
  const vendorRows = (contacts.data ?? []) as { vendor_id: string; vendors: { name: string; vendor_contacts: { id: string; name: string }[] } | null }[];
  return {
    people: (people ?? []).map((p) => ({ value: p.id, label: p.full_name })),
    categories: (categories ?? []).map((c) => ({ value: c.id, label: c.name })),
    departments: (departments ?? []).map((d) => ({ value: d.id, label: d.name })),
    stages: (stages ?? []).map((s) => ({ value: s.code, label: s.name })),
    milestones: (milestones.data ?? []).map((m, i) => ({ value: m.id, label: `M${i + 1} ${m.title}` })),
    vendors: vendorRows.map((v) => ({ value: v.vendor_id, label: v.vendors?.name ?? "Vendor" })),
    contacts: vendorRows.flatMap((v) => (v.vendors?.vendor_contacts ?? []).map((c) => ({ value: c.id, label: `${c.name} · ${v.vendors?.name ?? ""}` }))),
  };
}

export type FormOptions = Awaited<ReturnType<typeof formOptions>>;
