import { SelectField } from "@/components/form-fields";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type Option = { id: string; name: string };
type RoleOption = { code: string; name: string; description: string | null };

/** Name, department and role fields shared by the invite and edit forms. */
export function UserFields({
  departments,
  roles,
  value,
  roleCards = false,
}: {
  /** Roles as selectable cards in a grid, for forms with the width for it. */
  roleCards?: boolean;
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
      <SelectField
        label="Department"
        name="department_id"
        placeholder="No department"
        defaultValue={value?.department_id ?? ""}
        options={departments.map((d) => ({ value: d.id, label: d.name }))}
      />
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">Roles</legend>
        <div className={roleCards ? "grid gap-2 sm:grid-cols-2 md:grid-cols-3" : "grid gap-2"}>
        {roles.map((r) => (
          <label key={r.code} className={cn("flex items-start gap-2 text-sm", roleCards && "cursor-pointer rounded-lg border p-3 transition-colors hover:bg-muted/50 has-data-[state=checked]:border-primary has-data-[state=checked]:bg-primary/5")}>
            <Checkbox name="roles" value={r.code} defaultChecked={value?.roles.includes(r.code)} className="mt-0.5" />
            <span>
              <span className="font-medium">{r.name}</span>
              {r.description && <span className="block text-muted-foreground">{r.description}</span>}
            </span>
          </label>
        ))}
        </div>
      </fieldset>
    </>
  );
}
