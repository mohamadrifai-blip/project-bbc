import Link from "next/link";
import { Code } from "@/components/code";
import { compact, ilike, ListToolbar, param } from "@/components/list-toolbar";
import { PageHeader } from "@/components/page-header";
import { PAGE_SIZE, Pagination, pageParam } from "@/components/pagination";
import { Status } from "@/components/status";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { CAN, hasAnyRole, ROLES } from "@/lib/auth/permissions";
import { formatDate } from "@/lib/format";
import { PROJECT_STATUS, toOptions } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Projects" };

const OPEN = ["draft", "submitted", "in_progress"];

export default async function ProjectsPage({ searchParams }: PageProps<"/projects">) {
  const user = await requireRole(ROLES);
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const q = param(sp.q);
  const status = param(sp.status);

  const supabase = await createClient();
  let query = supabase
    .from("projects")
    .select("id, project_code, name, client_name, status, target_end_date, manager:profiles!projects_project_manager_id_fkey(full_name), requirements(status)", { count: "exact" })
    .order("project_code")
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) query = query.or(`name.ilike.${ilike(q)},project_code.ilike.${ilike(q)},client_name.ilike.${ilike(q)}`);
  if (status) query = query.eq("status", status);
  const { data: projects, count } = await query;

  return (
    <>
      <PageHeader
        title="Projects"
        description="Every user can see all projects. Only Procurement creates them."
        actions={hasAnyRole(user.roles, CAN.createProjects) && <Button asChild><Link href="/projects/new">New project</Link></Button>}
      />
      <ListToolbar q={q} placeholder="Code, name or client" filters={[{ name: "status", value: status, options: toOptions(PROJECT_STATUS), all: "All statuses" }]} />
      <div className="rounded-lg border">
        <div className="overflow-x-auto">
<Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Manager</TableHead>
              <TableHead className="text-right">Open requirements</TableHead>
              <TableHead>Target end</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!projects?.length && <TableRow><TableCell colSpan={7} className="text-muted-foreground">No projects match.</TableCell></TableRow>}
            {(projects ?? []).map((p) => (
              <TableRow key={p.id}>
                <TableCell><Link href={`/projects/${p.id}`} className="text-primary hover:underline"><Code>{p.project_code}</Code></Link></TableCell>
                <TableCell className="font-medium">{p.name}</TableCell>
                <TableCell>{p.client_name ?? "—"}</TableCell>
                <TableCell>{p.manager?.full_name ?? "—"}</TableCell>
                <TableCell className="tabular text-right">{p.requirements.filter((r) => OPEN.includes(r.status)).length}</TableCell>
                <TableCell className="tabular">{formatDate(p.target_end_date)}</TableCell>
                <TableCell><Status map={PROJECT_STATUS} value={p.status} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
</div>
        <Pagination page={page} total={count ?? 0} path="/projects" searchParams={compact({ q, status })} />
      </div>
    </>
  );
}
