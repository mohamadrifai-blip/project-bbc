import { Field, SelectField, TextAreaField, type Option } from "@/components/form-fields";
import { TRACKING_TYPES } from "@/lib/status";

type Product = {
  sku: string | null; name: string; category_id: string; brand: string | null; model: string | null; part_number: string | null;
  tracking_type: string; unit_id: string; minimum_stock: number | null; description: string | null;
};

export function ProductFields({ value, categories, units, disabled }: { value?: Product; categories: Option[]; units: Option[]; disabled?: boolean }) {
  return (
    <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-2">
      <Field label="Name" name="name" defaultValue={value?.name} required maxLength={200} className="sm:col-span-2" />
      <SelectField label="Category" name="category_id" defaultValue={value?.category_id ?? ""} options={categories} placeholder="Choose" required />
      <SelectField label="Stock unit" name="unit_id" defaultValue={value?.unit_id ?? ""} options={units} placeholder="Choose" required />
      <SelectField
        label="Tracking"
        name="tracking_type"
        defaultValue={value?.tracking_type ?? "bulk"}
        options={TRACKING_TYPES}
        disabled={!!value}
        title={value ? "Tracking cannot change once a product exists" : undefined}
      />
      <Field label="SKU" name="sku" defaultValue={value?.sku ?? ""} maxLength={60} />
      <Field label="Brand" name="brand" defaultValue={value?.brand ?? ""} />
      <Field label="Model" name="model" defaultValue={value?.model ?? ""} />
      <Field label="Part number" name="part_number" defaultValue={value?.part_number ?? ""} />
      <Field label="Minimum stock" name="minimum_stock" type="number" min={0} step="any" defaultValue={value?.minimum_stock ?? ""} />
      <TextAreaField label="Description" name="description" defaultValue={value?.description ?? ""} maxLength={2000} className="sm:col-span-2" />
    </fieldset>
  );
}
