import { Field, SelectField, TextAreaField, type Option } from "@/components/form-fields";
import { ACTIVITY_TYPES } from "@/lib/status";

type Activity = {
  activity_type: string; title: string; occurred_at: string; visibility: string; project_id: string | null;
  vendor_id: string | null; requirement_id: string | null; purchase_order_id: string | null; agenda: string | null; notes: string | null; decisions: string | null;
};

export function ActivityFields({
  value,
  occurredAt,
  canCommercial,
  projects,
  vendors,
  requirements,
  purchaseOrders,
  disabled,
}: {
  value?: Partial<Activity>;
  occurredAt: string;
  canCommercial: boolean;
  projects: Option[];
  vendors: Option[];
  requirements: Option[];
  purchaseOrders: Option[];
  disabled?: boolean;
}) {
  return (
    <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-3">
      <Field label="Title" name="title" defaultValue={value?.title} required maxLength={200} className="sm:col-span-3" />
      <SelectField label="Type" name="activity_type" defaultValue={value?.activity_type ?? "meeting"} options={ACTIVITY_TYPES} />
      <Field label="When (Jakarta time)" name="occurred_at" type="datetime-local" defaultValue={occurredAt} required />
      <SelectField
        label="Visible to"
        name="visibility"
        defaultValue={value?.visibility ?? "internal"}
        options={[
          { value: "internal", label: "Everyone" },
          ...(canCommercial || value?.visibility === "commercial" ? [{ value: "commercial", label: "Procurement and management only" }] : []),
        ]}
      />
      <SelectField label="Project" name="project_id" defaultValue={value?.project_id ?? ""} options={projects} placeholder="None" />
      <SelectField label="Vendor" name="vendor_id" defaultValue={value?.vendor_id ?? ""} options={vendors} placeholder="None" />
      <SelectField label="Requirement" name="requirement_id" defaultValue={value?.requirement_id ?? ""} options={requirements} placeholder="None" />
      {/* Roles outside po_tracking (R&D, Developer) get no options; keep the current link so saving does not drop it. */}
      {purchaseOrders.length > 0 ? (
        <SelectField label="Purchase order" name="purchase_order_id" defaultValue={value?.purchase_order_id ?? ""} options={purchaseOrders} placeholder="None" />
      ) : (
        <input type="hidden" name="purchase_order_id" value={value?.purchase_order_id ?? ""} />
      )}
      <TextAreaField label="Agenda" name="agenda" defaultValue={value?.agenda ?? ""} className="sm:col-span-3" />
      <TextAreaField label="Notes" name="notes" defaultValue={value?.notes ?? ""} rows={5} className="sm:col-span-3" />
      <TextAreaField label="Decisions" name="decisions" defaultValue={value?.decisions ?? ""} className="sm:col-span-3" />
    </fieldset>
  );
}

/** Choices for the optional links, loaded the same way on the create and detail pages. */
export async function linkOptions(supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>) {
  const [{ data: projects }, { data: vendors }, { data: requirements }, { data: pos }] = await Promise.all([
    supabase.from("projects").select("id, project_code, name").order("project_code"),
    supabase.from("vendors").select("id, vendor_code, name").order("name"),
    supabase.from("requirements").select("id, requirement_code, title").not("requirement_code", "is", null).order("requirement_code", { ascending: false }).limit(300),
    // po_tracking carries no amounts, so every role it serves can pick a PO here.
    supabase.from("po_tracking").select("purchase_order_id, po_number, vendor_name").eq("line_no", 1).order("po_date", { ascending: false }).limit(300),
  ]);
  return {
    projects: (projects ?? []).map((p) => ({ value: p.id, label: `${p.project_code} · ${p.name}` })),
    vendors: (vendors ?? []).map((v) => ({ value: v.id, label: `${v.name} (${v.vendor_code})` })),
    requirements: (requirements ?? []).map((r) => ({ value: r.id, label: `${r.requirement_code} · ${r.title}` })),
    purchaseOrders: (pos ?? []).map((p) => ({ value: p.purchase_order_id ?? "", label: `${p.po_number} · ${p.vendor_name}` })),
  };
}
