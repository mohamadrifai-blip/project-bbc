import type { ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { PageHeader } from "@/components/page-header";
import { ResultsLink } from "@/components/pending-navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requireRole } from "@/lib/auth/current-user";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { addListItem, setListItemActive, type ListKind } from "./actions";

export const metadata = { title: "Lists" };

type Item = { key: string; label: string; is_active: boolean };
type List = { kind: ListKind; title: string; items: Item[]; fields: ReactNode };

function Field({ id, label, className, ...props }: { id: string; label: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className={cn("grid min-w-40 flex-1 gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} {...props} />
    </div>
  );
}

/** On/off switch that posts the opposite state; the value is also written out for assistive tech. */
function ActiveSwitch({ kind, item }: { kind: ListKind; item: Item }) {
  return (
    <form action={setListItemActive.bind(null, kind, item.key, !item.is_active)}>
      <button
        type="submit"
        role="switch"
        aria-checked={item.is_active}
        aria-label={`${item.label}: ${item.is_active ? "active, turn off" : "inactive, turn on"}`}
        title={item.is_active ? "Active. Deactivate to stop it being chosen." : "Inactive. Activate to allow it again."}
        className={cn(
          "pressable relative inline-flex h-5 w-9 shrink-0 items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          item.is_active ? "bg-primary" : "bg-border",
        )}
      >
        <span className={cn("block size-4 rounded-full bg-background shadow-xs transition-transform", item.is_active ? "translate-x-[18px]" : "translate-x-0.5")} />
      </button>
    </form>
  );
}

export default async function ListsPage({ searchParams }: PageProps<"/settings/lists">) {
  await requireRole(["admin"]);
  const sp = await searchParams;
  const supabase = await createClient();
  const [departments, categories, units, currencies, techCategories] = await Promise.all([
    supabase.from("departments").select("id, name, is_active").order("name"),
    supabase.from("categories").select("id, name, is_active").order("name"),
    supabase.from("units").select("id, code, name, is_active").order("code"),
    supabase.from("currencies").select("code, name, minor_unit, is_active").order("code"),
    supabase.from("technology_categories").select("id, name, is_active").order("name"),
  ]);

  const lists: List[] = [
    {
      kind: "departments",
      title: "Departments",
      items: (departments.data ?? []).map((d) => ({ key: d.id, label: d.name, is_active: d.is_active })),
      fields: <Field id="dep-name" name="name" label="Name" required maxLength={100} />,
    },
    {
      kind: "categories",
      title: "Categories",
      items: (categories.data ?? []).map((c) => ({ key: c.id, label: c.name, is_active: c.is_active })),
      fields: <Field id="cat-name" name="name" label="Name" required maxLength={100} />,
    },
    {
      kind: "technology_categories",
      title: "Technology categories",
      items: (techCategories.data ?? []).map((c) => ({ key: c.id, label: c.name, is_active: c.is_active })),
      fields: <Field id="tech-name" name="name" label="Name" required maxLength={100} placeholder="IoT gateways" />,
    },
    {
      kind: "units",
      title: "Units",
      items: (units.data ?? []).map((u) => ({ key: u.id, label: `${u.code} · ${u.name}`, is_active: u.is_active })),
      fields: (
        <>
          <Field id="unit-code" name="code" label="Code" required maxLength={20} placeholder="box" className="max-w-28 min-w-24 flex-none" />
          <Field id="unit-name" name="name" label="Name" required maxLength={100} />
        </>
      ),
    },
    {
      kind: "currencies",
      title: "Currencies",
      items: (currencies.data ?? []).map((c) => ({ key: c.code, label: `${c.code} · ${c.name}`, is_active: c.is_active })),
      fields: (
        <>
          <Field id="cur-code" name="code" label="Code" required maxLength={3} placeholder="JPY" className="max-w-24 min-w-20 flex-none" />
          <Field id="cur-name" name="name" label="Name" required maxLength={100} />
          <Field id="cur-minor" name="minor_unit" label="Decimals" type="number" min={0} max={4} defaultValue={2} required className="max-w-24 min-w-20 flex-none" />
        </>
      ),
    },
  ];

  const wanted = typeof sp.list === "string" ? sp.list : "";
  const current = lists.find((l) => l.kind === wanted) ?? lists[0];
  const active = current.items.filter((i) => i.is_active).length;

  return (
    <>
      <PageHeader title="Lists" description="Values used across the system. Deactivate a value to stop it being chosen; records that already use it keep it." />
      <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start">
        <nav aria-label="Lists" className="flex gap-1 overflow-x-auto lg:sticky lg:top-20 lg:flex-col lg:overflow-visible">
          {lists.map((l) => {
            const on = l.kind === current.kind;
            return (
              <ResultsLink
                key={l.kind}
                href={`/settings/lists?list=${l.kind}`}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "pressable flex shrink-0 items-center justify-between gap-3 rounded-md px-3 py-2 text-sm whitespace-nowrap",
                  on ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                )}
              >
                {l.title}
                <span className="tabular text-xs text-muted-foreground">{l.items.length}</span>
              </ResultsLink>
            );
          })}
        </nav>

        <section aria-labelledby="list-title" className="min-w-0 rounded-lg border">
          <div className="grid gap-4 border-b p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="list-title" className="text-base font-semibold">{current.title}</h2>
              <p className="text-sm text-muted-foreground">
                {current.items.length === 0 ? "No values yet" : `${active} active${active < current.items.length ? `, ${current.items.length - active} inactive` : ""}`}
              </p>
            </div>
            <ActionForm key={current.kind} action={addListItem.bind(null, current.kind)} submitLabel="Add" resetOnSuccess className="flex flex-wrap items-end gap-2">
              {current.fields}
            </ActionForm>
          </div>
          {current.items.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Add the first value above.</p>
          ) : (
            <ul className="divide-y text-sm">
              {current.items.map((item) => (
                <li key={item.key} className="flex min-h-12 items-center justify-between gap-3 px-4 py-2">
                  <span className={cn("min-w-0 break-words", !item.is_active && "text-muted-foreground")}>{item.label}</span>
                  <ActiveSwitch kind={current.kind} item={item} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
