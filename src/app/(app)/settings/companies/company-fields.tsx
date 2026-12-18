import { CountryField } from "@/components/country-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Company = { legal_name: string; country_code: string; tax_id: string | null; address: string | null };

export function CompanyFields({ value }: { value?: Company }) {
  return (
    <>
      <div className="grid gap-2">
        <Label htmlFor="legal_name">Legal name</Label>
        <Input id="legal_name" name="legal_name" defaultValue={value?.legal_name} required maxLength={200} placeholder="PT … / … Pte. Ltd." />
      </div>
      <CountryField defaultValue={value?.country_code} required className="gap-2" />
      <div className="grid gap-2">
        <Label htmlFor="tax_id">Tax ID (NPWP or equivalent)</Label>
        <Input id="tax_id" name="tax_id" defaultValue={value?.tax_id ?? ""} maxLength={50} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="address">Address</Label>
        <textarea id="address" name="address" defaultValue={value?.address ?? ""} maxLength={500} rows={3} className="rounded-md border bg-transparent px-3 py-2 text-sm" />
      </div>
    </>
  );
}
