import { ACTION_ICONS } from "@/components/icons";
import Link from "next/link";
import { compact, ilike, ListToolbar, param } from "@/components/list-toolbar";
import { EmptyListRow } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PAGE_SIZE, Pagination, pageParam } from "@/components/pagination";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { ROLES } from "@/lib/auth/permissions";
import { formatDateTime } from "@/lib/format";
import { ALL_ACTIVITY_TYPES, labelOf } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Activities" };

export default async function ActivitiesPage({ searchParams }: PageProps<"/activities">) {
  await requireRole(ROLES);
  const sp = await searchParams;
  const filtered = Object.entries(sp).some(([k, v]) => k !== "page" && !!v);
  const page = pageParam(sp.page);
  const q = param(sp.q);
  const type = param(sp.type);
  const supabase = await createClient();
  let query = supabase
    .from("activities")
    .select("id, title, activity_type, occurred_at, visibility, projects(project_code), vendors(name), requirements(requirement_code), creator:profiles!activities_created_by_fkey(full_name)", { count: "exact" })
    .order("occurred_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) query = query.ilike("title", ilike(q));
  if (type) query = query.eq("activity_type", type);
  const { data: rows, count } = await query;

  return (
    <>
      <PageHeader
        title="Activities"
        description="Meetings, calls and visits, with what was decided and who follows up."
        actions={<Button asChild><Link href="/activities/new"><ACTION_ICONS.create />Log activity</Link></Button>}
      />
      <ListToolbar q={q} placeholder="Title" filters={[{ name: "type", value: type, options: ALL_ACTIVITY_TYPES, all: "All types" }]} />
      <div className="rounded-lg border">
        <div className="overflow-x-auto">
<Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Linked to</TableHead>
              <TableHead>Logged by</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!rows?.length && <EmptyListRow colSpan={5} noun="activities" filtered={filtered} path="/activities" />}
            {(rows ?? []).map((a) => (
              <TableRow key={a.id}>
                <TableCell className="tabular">{formatDateTime(a.occurred_at)}</TableCell>
                <TableCell>
                  <Link href={`/activities/${a.id}`} className="font-medium text-primary hover:underline">{a.title}</Link>
                  {a.visibility === "commercial" && <StatusBadge tone="neutral" className="ml-2">Commercial</StatusBadge>}
                </TableCell>
                <TableCell>{labelOf(ALL_ACTIVITY_TYPES, a.activity_type)}</TableCell>
                <TableCell className="text-muted-foreground">
                  {[a.projects?.project_code, a.vendors?.name, a.requirements?.requirement_code].filter(Boolean).join(" · ") || "—"}
                </TableCell>
                <TableCell>{a.creator?.full_name}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
</div>
        <Pagination page={page} total={count ?? 0} path="/activities" searchParams={compact({ q, type })} />
      </div>
    </>
  );
}
