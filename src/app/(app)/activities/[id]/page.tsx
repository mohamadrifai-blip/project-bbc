import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { ACTION_ITEM_SELECT, ActionItemsTable, NewActionItem } from "@/components/action-items";
import { AuditHistory } from "@/components/audit-history";
import { DocumentsPanel } from "@/components/documents-panel";
import { Field, SelectField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/current-user";
import { hasAnyRole, ROLES } from "@/lib/auth/permissions";
import { formatDateTime, toJakartaInput } from "@/lib/format";
import { ACTIVITY_TYPES, labelOf } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { addParticipant, removeParticipant, updateActivity } from "../actions";
import { ActivityFields, linkOptions } from "../activity-fields";

export const metadata = { title: "Activity · Procurement Hub" };

export default async function ActivityPage({ params }: PageProps<"/activities/[id]">) {
  const user = await requireRole(ROLES);
  const { id } = await params;
  const supabase = await createClient();
  const { data: a } = await supabase
    .from("activities")
    .select(
      "*, creator:profiles!activities_created_by_fkey(full_name), activity_participants(id, external_name, external_organization, user:profiles(full_name), contact:vendor_contacts(name, vendors(name)))",
    )
    .eq("id", id)
    .maybeSingle();
  if (!a) notFound();

  const [options, { data: people }, { data: contacts }, { data: actions }] = await Promise.all([
    linkOptions(supabase),
    supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name"),
    a.vendor_id ? supabase.from("vendor_contacts").select("id, name").eq("vendor_id", a.vendor_id).order("name") : Promise.resolve({ data: [] }),
    supabase.from("action_items").select(ACTION_ITEM_SELECT).eq("activity_id", id).order("created_at"),
  ]);
  const isCreator = a.created_by === user.id;
  const peopleOptions = (people ?? []).map((p) => ({ value: p.id, label: p.full_name }));
  const path = `/activities/${id}`;

  return (
    <>
      <Link href="/activities" className="text-sm text-muted-foreground hover:underline">← Activities</Link>
      <PageHeader
        title={a.title}
        description={`${labelOf(ACTIVITY_TYPES, a.activity_type)} · ${formatDateTime(a.occurred_at)} · logged by ${a.creator?.full_name ?? "—"}`}
        actions={a.visibility === "commercial" ? <StatusBadge tone="neutral">Procurement and management only</StatusBadge> : undefined}
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="grid min-w-0 gap-6">
          <section className="grid gap-3">
            <h2 className="text-base font-semibold">Action items</h2>
            <ActionItemsTable rows={actions ?? []} />
            <NewActionItem links={{ activity_id: id, project_id: a.project_id ?? undefined, vendor_id: a.vendor_id ?? undefined, requirement_id: a.requirement_id ?? undefined, purchase_order_id: a.purchase_order_id ?? undefined }} backTo={path} people={peopleOptions} />
          </section>
          <Card>
            <CardHeader><CardTitle>Record</CardTitle></CardHeader>
            <CardContent>
              <ActionForm action={updateActivity.bind(null, id)} submitLabel="Save changes">
                <ActivityFields
                  value={a}
                  occurredAt={toJakartaInput(a.occurred_at)}
                  canCommercial={hasAnyRole(user.roles, ["procurement", "approver"])}
                  disabled={!isCreator}
                  {...options}
                />
              </ActionForm>
            </CardContent>
          </Card>
          <DocumentsPanel parentType="activity" parentId={id} pagePath={path} canAttach={isCreator} />
        </div>
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader><CardTitle>Participants</CardTitle></CardHeader>
            <CardContent className="grid gap-4 text-sm">
              {a.activity_participants.length === 0 && <p className="text-muted-foreground">None recorded.</p>}
              <ul className="grid gap-2">
                {a.activity_participants.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2">
                    <span>
                      {p.user?.full_name ?? p.contact?.name ?? p.external_name}
                      <span className="text-muted-foreground">
                        {p.user ? " · staff" : p.contact ? ` · ${p.contact.vendors?.name ?? "vendor"}` : p.external_organization ? ` · ${p.external_organization}` : ""}
                      </span>
                    </span>
                    {isCreator && (
                      <form action={removeParticipant.bind(null, id, p.id)}>
                        <Button type="submit" variant="ghost" size="sm">Remove</Button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
              {isCreator && (
                <ActionForm action={addParticipant.bind(null, id)} submitLabel="Add participant" resetOnSuccess className="grid gap-3 border-t pt-4">
                  <SelectField
                    label="Person"
                    name="who"
                    placeholder="Someone outside (type below)"
                    options={[
                      ...peopleOptions.map((p) => ({ value: `user:${p.value}`, label: p.label })),
                      ...(contacts ?? []).map((c) => ({ value: `contact:${c.id}`, label: `${c.name} (vendor contact)` })),
                    ]}
                  />
                  <Field label="Outside participant" name="external_name" placeholder="Name" />
                  <Field label="Organization" name="external_organization" />
                </ActionForm>
              )}
            </CardContent>
          </Card>
          <AuditHistory tables={["activities", "activity_participants"]} recordId={id} />
        </div>
      </div>
    </>
  );
}
