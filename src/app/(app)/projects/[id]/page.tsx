import { ACTION_ICONS } from "@/components/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { Code } from "@/components/code";
import { EditDialog } from "@/components/edit-dialog";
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
import { Facts, Section } from "@/components/section";
import { requireRole } from "@/lib/auth/current-user";
import { ROLES } from "@/lib/auth/permissions";
import { formatDate, todayJakarta } from "@/lib/format";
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
  const manager = peopleOptions.find((p) => p.value === project.project_manager_id)?.label
    ?? project.project_members.find((m) => m.user_id === project.project_manager_id)?.profiles?.full_name;
  const path = `/projects/${id}`;

  return (
    <>
      <BackLink href="/projects">Projects</BackLink>
      <PageHeader
        code={project.project_code}
        title={project.name}
        meta={project.client_name ?? undefined}
        actions={
          <Button asChild variant="outline"><Link href={`/requirements/new?project=${project.id}`}><ACTION_ICONS.create />New requirement</Link></Button>
        }
      />
      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid content-start gap-4 rounded-lg border p-4 xl:col-start-2 xl:row-start-1">
          <div className="flex items-center justify-between gap-2">
            <Status map={PROJECT_STATUS} value={project.status} />
            {canEdit && (
              <EditDialog title="Edit project" action={updateProject}>
                <input type="hidden" name="id" value={project.id} />
                <ProjectFields value={project} people={peopleOptions} />
              </EditDialog>
            )}
          </div>
          <Timeline start={project.start_date} end={project.target_end_date} />
          <Facts
            items={[
              { label: "Manager", value: manager },
              { label: "Contract no.", value: project.client_contract_number && <Code>{project.client_contract_number}</Code> },
              { label: "Contract date", value: project.client_contract_date && formatDate(project.client_contract_date) },
              { label: "Description", value: project.description },
            ]}
          />
        </div>
        <div className="grid min-w-0 content-start gap-10 xl:col-start-1 xl:row-span-2 xl:row-start-1">
          <Section title="Requirements" count={(requirements ?? []).length}>
            {requirements?.length ? (
              <RequirementsTable rows={requirements} showProject={false} />
            ) : (
              <EmptyState>No requirements for this project yet.</EmptyState>
            )}
          </Section>
          <PurchaseOrdersPanel projectId={id} />
          <RelatedInitiatives projectId={id} />
          <DocumentsPanel parentType="project" parentId={project.id} pagePath={path} canAttach={canEdit} />
        </div>
        <div className="grid min-w-0 content-start gap-10 xl:col-start-2 xl:row-start-2">
          <Section
            title="Team"
            count={project.project_members.length}
            aside={canManageTeam && (
              <EditDialog title="Add to the team" label="Add member" submitLabel="Add to team" icon={<ACTION_ICONS.create />} action={addMember.bind(null, project.id)} resetOnSuccess>
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField label="Person" name="user_id" options={peopleOptions} placeholder="Choose" required />
                  <Field label="Role in project" name="project_role" placeholder="Engineer, coordinator…" />
                </div>
              </EditDialog>
            )}
          >
            {project.project_members.length === 0 ? (
              <p className="text-sm text-muted-foreground">No team members yet.</p>
            ) : (
              <ul className="divide-y border-y text-sm">
                {project.project_members.map((m) => (
                  <li key={m.user_id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="font-medium">{m.profiles?.full_name}</p>
                      {m.project_role && <p className="text-muted-foreground">{m.project_role}</p>}
                    </div>
                    {canManageTeam && (
                      <form action={removeMember.bind(null, project.id, m.user_id)}>
                        <Button type="submit" variant="ghost" size="sm">Remove</Button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <AuditHistory tables={["projects", "project_members"]} recordId={project.id} />
        </div>
      </div>
    </>
  );
}

/** Where the project stands between its start and target end date; dates alone when one is missing. */
function Timeline({ start, end }: { start: string | null; end: string | null }) {
  if (!start && !end) return <p className="text-sm text-muted-foreground">No dates set.</p>;
  const day = (d: string) => Date.parse(`${d}T00:00:00Z`);
  const share = start && end && day(end) > day(start) ? Math.min(1, Math.max(0, (day(todayJakarta()) - day(start)) / (day(end) - day(start)))) : null;
  return (
    <div className="grid gap-1.5 text-sm">
      <p className="text-xs text-muted-foreground">Timeline</p>
      {share !== null && (
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(share * 100)}%` }} />
        </div>
      )}
      <p className="flex justify-between gap-2">
        <span><span className="sr-only">Start </span>{formatDate(start)}</span>
        <span><span className="sr-only">Target end </span>{formatDate(end)}</span>
      </p>
    </div>
  );
}
