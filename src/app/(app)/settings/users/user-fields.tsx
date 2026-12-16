import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Option = { id: string; name: string };
type RoleOption = { code: string; name: string; description: string | null };

/** Name, department and role fields shared by the invite and edit forms. */
export function UserFields({
  departments,
  roles,
  value,
}: {
  departments: Option[];
  roles: RoleOption[];
  value?: { full_name: string; department_id: string | null; roles: string[] };
}) {
  return (
    <>
      <div className="grid gap-2">
        <Label htmlFor="full_name">Full name</Label>
        <Input id="full_name" name="full_name" defaultValue={value?.full_name} required maxLength={120} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="department_id">Department</Label>
        <select
          id="department_id"
          name="department_id"
          defaultValue={value?.department_id ?? ""}
          className="h-9 rounded-md border bg-transparent px-3 text-sm"
        >
          <option value="">No department</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
      </div>
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">Roles</legend>
        {roles.map((r) => (
          <label key={r.code} className="flex items-start gap-2 text-sm">
            <Checkbox name="roles" value={r.code} defaultChecked={value?.roles.includes(r.code)} className="mt-0.5" />
            <span>
              <span className="font-medium">{r.name}</span>
              {r.description && <span className="block text-muted-foreground">{r.description}</span>}
            </span>
          </label>
        ))}
      </fieldset>
    </>
  );
}
