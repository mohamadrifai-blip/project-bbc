import { Field, SelectField, TextAreaField, type Option } from "@/components/form-fields";
import { PROJECT_STATUS, toOptions } from "@/lib/status";

type Project = {
  name: string; client_name: string | null; description: string | null; status: string; start_date: string | null;
  target_end_date: string | null; project_manager_id: string | null; client_contract_number: string | null; client_contract_date: string | null;
};

export function ProjectFields({ value, people, disabled }: { value?: Project; people: Option[]; disabled?: boolean }) {
  return (
    <fieldset disabled={disabled} className="grid items-start gap-4 sm:grid-cols-2">
      <Field label="Name" name="name" defaultValue={value?.name} required maxLength={200} className="sm:col-span-2" />
      <Field label="Client" name="client_name" defaultValue={value?.client_name ?? ""} maxLength={200} />
      <SelectField label="Status" name="status" defaultValue={value?.status ?? "active"} options={toOptions(PROJECT_STATUS)} />
      <SelectField label="Project manager" name="project_manager_id" defaultValue={value?.project_manager_id ?? ""} options={people} placeholder="Not set" />
      <div />
      <Field label="Start date" name="start_date" type="date" defaultValue={value?.start_date ?? ""} />
      <Field label="Target end date" name="target_end_date" type="date" defaultValue={value?.target_end_date ?? ""} />
      <Field label="Client contract no." name="client_contract_number" defaultValue={value?.client_contract_number ?? ""} maxLength={100} hint="Printed on draft AWB instructions" />
      <Field label="Contract date" name="client_contract_date" type="date" defaultValue={value?.client_contract_date ?? ""} />
      <TextAreaField label="Description" name="description" defaultValue={value?.description ?? ""} maxLength={2000} className="sm:col-span-2" />
    </fieldset>
  );
}
