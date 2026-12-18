import { Field, SelectField, TextAreaField, type Option } from "@/components/form-fields";
import { PRIORITY, toOptions } from "@/lib/status";

type Header = {
  title: string; description: string | null; justification: string | null; priority: string;
  required_by_date: string | null; requesting_department_id: string | null;
};

export function RequirementFields({ value, departments, disabled }: { value?: Header; departments: Option[]; disabled?: boolean }) {
  return (
    <fieldset disabled={disabled} className="grid items-start gap-4 sm:grid-cols-2">
      <Field label="Title" name="title" defaultValue={value?.title} required maxLength={200} className="sm:col-span-2" placeholder="What is needed, in a few words" />
      <SelectField label="Priority" name="priority" defaultValue={value?.priority ?? "normal"} options={toOptions(PRIORITY)} />
      <Field label="Needed by" name="required_by_date" type="date" defaultValue={value?.required_by_date ?? ""} />
      <SelectField label="Requesting department" name="requesting_department_id" defaultValue={value?.requesting_department_id ?? ""} options={departments} placeholder="Not set" />
      <div />
      <TextAreaField label="Description" name="description" defaultValue={value?.description ?? ""} maxLength={2000} className="sm:col-span-2" />
      <TextAreaField label="Justification" name="justification" defaultValue={value?.justification ?? ""} maxLength={2000} className="sm:col-span-2" placeholder="Why it is needed" />
    </fieldset>
  );
}
