import { ACTION_ICONS } from "@/components/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AuditHistory } from "@/components/audit-history";
import { DocumentsPanel } from "@/components/documents-panel";
import { RelatedInitiatives } from "@/components/development/related-initiatives";
import { Field, SelectField } from "@/components/form-fields";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { REQUIREMENT_ROW_SELECT, RequirementsTable } from "@/components/requirements-table";
import { Status } from "@/components/status";
import { Button } from "@/components/ui/button";
import { PurchaseOrdersPanel } from "@/components/purchase-orders-panel";
import { Section } from "@/components/section";
import { requireRole } from "@/lib/auth/current-user";
import { ROLES } from "@/lib/auth/permissions";
import { PROJECT_STATUS } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { addMember, removeMember, updateProject } from "../actions";
import { ProjectFields } from "../project-fields";

/** The record's own name in the browser tab (audit #15); RLS decides whether it is found. */
export async function generateMetadata({ params }: PageProps<"/projects/[id]">): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("projects").select("project_code, name").eq("id", id).maybeSingle();
  return { title: data ? `${data.project_code} · ${data.name}` : "Project" };
}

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
      <BackLink href="/projects">Projects</BackLink>
      <PageHeader
        code={project.project_code}
        title={project.name}
        meta={project.client_name ?? undefined}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Status map={PROJECT_STATUS} value={project.status} />
            <Button asChild variant="outline"><Link href={`/requirements/new?project=${project.id}`}><ACTION_ICONS.create />New requirement</Link></Button>
          </div>
        }
      />
      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 content-start gap-10">
          <Section title="Requirements" count={(requirements ?? []).length}>
            {requirements?.length ? (
              <RequirementsTable rows={requirements} showProject={false} />
            ) : (
              <EmptyState>No requirements for this project yet.</EmptyState>
            )}
          </Section>
          <PurchaseOrdersPanel projectId={id} />
          <RelatedInitiatives projectId={id} />
          <Section title="Details">
              <ActionForm action={updateProject} submitLabel="Save changes">
                <input type="hidden" name="id" value={project.id} />
                <ProjectFields value={project} people={peopleOptions} disabled={!canEdit} />
              </ActionForm>
            </Section>
          <DocumentsPanel parentType="project" parentId={project.id} pagePath={path} canAttach={canEdit} />
        </div>
        <div className="grid min-w-0 content-start gap-10">
          <Section title="Team"><div className="grid gap-4">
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
            </div></Section>
          <AuditHistory tables={["projects", "project_members"]} recordId={project.id} />
        </div>
      </div>
    </>
  );
}
