import type { ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/section";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requireRole } from "@/lib/auth/current-user";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/server";
import { addListItem, setListItemActive, type ListKind } from "./actions";

export const metadata = { title: "Lists" };

type Item = { key: string; label: string; is_active: boolean };

function ListCard({ title, kind, items, fields }: { title: string; kind: ListKind; items: Item[]; fields: ReactNode }) {
  return (
    <Section title={title} count={items.length} className="mb-10 break-inside-avoid">
      {items.length === 0 && <p className="text-sm text-muted-foreground">No values yet.</p>}
      <ul className="divide-y border-b text-sm empty:hidden">
        {items.map((item) => (
          <li key={item.key} className="flex min-h-11 items-center justify-between gap-3 py-1.5">
            <span className={item.is_active ? "min-w-0 break-words" : "min-w-0 break-words text-muted-foreground"}>{item.label}</span>
            <div className="flex shrink-0 items-center gap-1">
              {!item.is_active && <StatusBadge tone="neutral">Inactive</StatusBadge>}
              <form action={setListItemActive.bind(null, kind, item.key, !item.is_active)}>
                <Button type="submit" variant="ghost" size="sm">{item.is_active ? "Deactivate" : "Activate"}</Button>
              </form>
            </div>
          </li>
        ))}
      </ul>
      <ActionForm action={addListItem.bind(null, kind)} submitLabel="Add" resetOnSuccess className="flex flex-wrap items-end gap-2">
        {fields}
      </ActionForm>
    </Section>
  );
}

function Field({ id, label, className, ...props }: { id: string; label: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className={cn("grid min-w-40 flex-1 gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} {...props} />
    </div>
  );
}

export default async function ListsPage() {
  await requireRole(["admin"]);
  const supabase = await createClient();
  const [departments, categories, units, currencies, techCategories] = await Promise.all([
    supabase.from("departments").select("id, name, is_active").order("name"),
    supabase.from("categories").select("id, name, is_active").order("name"),
    supabase.from("units").select("id, code, name, is_active").order("code"),
    supabase.from("currencies").select("code, name, minor_unit, is_active").order("code"),
    supabase.from("technology_categories").select("id, name, is_active").order("name"),
  ]);

  return (
    <>
      <PageHeader title="Lists" description="Values used across the system. Deactivate a value to stop it being chosen; records that already use it keep it." />
      <div className="lg:columns-2 lg:gap-x-10">
        <ListCard
          title="Departments"
          kind="departments"
          items={(departments.data ?? []).map((d) => ({ key: d.id, label: d.name, is_active: d.is_active }))}
          fields={<Field id="dep-name" name="name" label="Name" required maxLength={100} />}
        />
        <ListCard
          title="Categories"
          kind="categories"
          items={(categories.data ?? []).map((c) => ({ key: c.id, label: c.name, is_active: c.is_active }))}
          fields={<Field id="cat-name" name="name" label="Name" required maxLength={100} />}
        />
        <ListCard
          title="Technology categories"
          kind="technology_categories"
          items={(techCategories.data ?? []).map((c) => ({ key: c.id, label: c.name, is_active: c.is_active }))}
          fields={<Field id="tech-name" name="name" label="Name" required maxLength={100} placeholder="IoT gateways" />}
        />
        <ListCard
          title="Units"
          kind="units"
          items={(units.data ?? []).map((u) => ({ key: u.id, label: `${u.code} · ${u.name}`, is_active: u.is_active }))}
          fields={
            <>
              <Field id="unit-code" name="code" label="Code" required maxLength={20} placeholder="box" className="max-w-28 min-w-24 flex-none" />
              <Field id="unit-name" name="name" label="Name" required maxLength={100} />
            </>
          }
        />
        <ListCard
          title="Currencies"
          kind="currencies"
          items={(currencies.data ?? []).map((c) => ({ key: c.code, label: `${c.code} · ${c.name}`, is_active: c.is_active }))}
          fields={
            <>
              <Field id="cur-code" name="code" label="Code" required maxLength={3} placeholder="JPY" className="max-w-24 min-w-20 flex-none" />
              <Field id="cur-name" name="name" label="Name" required maxLength={100} />
              <Field id="cur-minor" name="minor_unit" label="Decimals" type="number" min={0} max={4} defaultValue={2} required className="max-w-24 min-w-20 flex-none" />
            </>
          }
        />
      </div>
    </>
  );
}
