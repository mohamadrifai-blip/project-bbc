import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AuditHistory } from "@/components/audit-history";
import { Code } from "@/components/code";
import { DocumentsPanel } from "@/components/documents-panel";
import { Field, SelectField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { REQUIREMENT_ROW_SELECT, RequirementsTable } from "@/components/requirements-table";
import { Status } from "@/components/status";
import { Button } from "@/components/ui/button";
import { PurchaseOrdersPanel } from "@/components/purchase-orders-panel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/current-user";
import { ROLES } from "@/lib/auth/permissions";
import { PROJECT_STATUS } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { addMember, removeMember, updateProject } from "../actions";
import { ProjectFields } from "../project-fields";

export default async function ProjectPage({ params }: PageProps<"/projects/[id]">) {
  const user = await requireRole(ROLES);
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: project }, { data: people }, { data: requirements }] = await Promise.all([
    supabase.from("projects").select("*, project_members(user_id, project_role, profiles(full_name))").eq("id", id).maybeSingle(),
    supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name"),
    supabase.from("requirements").select(REQUIREMENT_ROW_SELECT).eq("project_id", id).order("created_at", { ascending: false }),
  ]);
  if (!project) notFound();

  const isProcurement = user.roles.includes("procurement");
  const isManager = project.project_manager_id === user.id;
  const isTeam = isManager || project.project_members.some((m) => m.user_id === user.id);
  const canEdit = isProcurement || isTeam;
  const canManageTeam = isProcurement || isManager;
  const peopleOptions = (people ?? []).map((p) => ({ value: p.id, label: p.full_name }));
  const path = `/projects/${id}`;

  return (
    <>
      <Link href="/projects" className="text-sm text-muted-foreground hover:underline">← Projects</Link>
      <PageHeader
        title={project.name}
        description={project.client_name ?? undefined}
        actions={
          <div className="flex items-center gap-3">
            <Code>{project.project_code}</Code>
            <Status map={PROJECT_STATUS} value={project.status} />
            <Button asChild variant="outline"><Link href={`/requirements/new?project=${project.id}`}>New requirement</Link></Button>
          </div>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        <div className="grid gap-6">
          <section className="grid gap-3">
            <h2 className="text-base font-semibold">Requirements</h2>
            <RequirementsTable rows={requirements ?? []} showProject={false} />
            <PurchaseOrdersPanel projectId={id} />
          </section>
          <Card>
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent>
              <ActionForm action={updateProject} submitLabel="Save changes">
                <input type="hidden" name="id" value={project.id} />
                <ProjectFields value={project} people={peopleOptions} disabled={!canEdit} />
              </ActionForm>
            </CardContent>
          </Card>
          <DocumentsPanel parentType="project" parentId={project.id} pagePath={path} canAttach={canEdit} />
        </div>
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader><CardTitle>Team</CardTitle></CardHeader>
            <CardContent className="grid gap-4">
              <ul className="grid gap-2 text-sm">
                {project.project_members.length === 0 && <li className="text-muted-foreground">No team members yet.</li>}
                {project.project_members.map((m) => (
                  <li key={m.user_id} className="flex items-center justify-between gap-2">
                    <span><span className="font-medium">{m.profiles?.full_name}</span>{m.project_role && <span className="text-muted-foreground"> · {m.project_role}</span>}</span>
                    {canManageTeam && (
                      <form action={removeMember.bind(null, project.id, m.user_id)}>
                        <Button type="submit" variant="ghost" size="sm">Remove</Button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
              {canManageTeam && (
                <ActionForm action={addMember.bind(null, project.id)} submitLabel="Add to team" resetOnSuccess className="grid gap-3 border-t pt-4">
                  <SelectField label="Person" name="user_id" options={peopleOptions} placeholder="Choose" required />
                  <Field label="Role in project" name="project_role" placeholder="Engineer, coordinator…" />
                </ActionForm>
              )}
            </CardContent>
          </Card>
          <AuditHistory tables={["projects", "project_members"]} recordId={project.id} />
        </div>
      </div>
    </>
  );
}
