import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { ActionItemFields } from "@/components/action-items";
import { AuditHistory } from "@/components/audit-history";
import { Code } from "@/components/code";
import { SelectField, TextAreaField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { Status } from "@/components/status";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/current-user";
import { ROLES } from "@/lib/auth/permissions";
import { formatDateTime } from "@/lib/format";
import { ACTION_STATUS, PRIORITY, toOptions } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { setActionStatus, updateActionItem } from "../../activities/actions";

export const metadata = { title: "Action item · Procurement Hub" };

export default async function ActionItemPage({ params }: PageProps<"/action-items/[id]">) {
  const user = await requireRole(ROLES);
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: a }, { data: people }] = await Promise.all([
    supabase
      .from("action_items")
      .select(
        "*, creator:profiles!action_items_created_by_fkey(full_name), activities(id, title), projects(id, project_code), vendors(id, name), requirements(id, requirement_code)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name"),
  ]);
  if (!a) notFound();
  const canEdit = user.id === a.assigned_to || user.id === a.created_by;

  return (
    <>
      <Link href="/action-items" className="text-sm text-muted-foreground hover:underline">← Action items</Link>
      <PageHeader
        title={a.title}
        description={`Created by ${a.creator?.full_name ?? "—"} · ${formatDateTime(a.created_at)}`}
        actions={<div className="flex items-center gap-2"><Status map={PRIORITY} value={a.priority} /><Status map={ACTION_STATUS} value={a.status} /></div>}
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="grid min-w-0 content-start gap-6">
          <Card>
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent>
              <ActionForm action={updateActionItem.bind(null, id)} submitLabel="Save changes">
                <ActionItemFields people={(people ?? []).map((p) => ({ value: p.id, label: p.full_name }))} value={a} disabled={!canEdit} />
              </ActionForm>
            </CardContent>
          </Card>
          {(a.activities || a.projects || a.vendors || a.requirements) && (
            <Card>
              <CardHeader><CardTitle>Linked to</CardTitle></CardHeader>
              <CardContent className="grid gap-1 text-sm">
                {a.activities && <Link href={`/activities/${a.activities.id}`} className="text-primary hover:underline">Activity: {a.activities.title}</Link>}
                {a.projects && <Link href={`/projects/${a.projects.id}`} className="text-primary hover:underline">Project <Code>{a.projects.project_code}</Code></Link>}
                {a.vendors && <Link href={`/vendors/${a.vendors.id}`} className="text-primary hover:underline">Vendor: {a.vendors.name}</Link>}
                {a.requirements && <Link href={`/requirements/${a.requirements.id}`} className="text-primary hover:underline">Requirement <Code>{a.requirements.requirement_code}</Code></Link>}
              </CardContent>
            </Card>
          )}
        </div>
        <div className="grid content-start gap-6">
          {canEdit && (
            <Card>
              <CardHeader><CardTitle>Status</CardTitle></CardHeader>
              <CardContent>
                <ActionForm action={setActionStatus.bind(null, id)} submitLabel="Update status">
                  <SelectField label="Status" name="status" defaultValue={a.status} options={toOptions(ACTION_STATUS)} />
                  <TextAreaField label="Completion notes" name="completion_notes" defaultValue={a.completion_notes ?? ""} />
                </ActionForm>
                {a.completed_at && <p className="mt-3 text-xs text-muted-foreground">Done {formatDateTime(a.completed_at)}</p>}
              </CardContent>
            </Card>
          )}
          <AuditHistory tables={["action_items"]} recordId={id} />
        </div>
      </div>
    </>
  );
}
