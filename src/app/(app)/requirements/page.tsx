import { ACTION_ICONS } from "@/components/icons";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { compact, ilike, ListToolbar, param, statusChips } from "@/components/list-toolbar";
import { PageHeader } from "@/components/page-header";
import { PAGE_SIZE, Pagination, pageParam } from "@/components/pagination";
import { REQUIREMENT_ROW_SELECT, RequirementsTable } from "@/components/requirements-table";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/current-user";
import { canReadCommercial, ROLES } from "@/lib/auth/permissions";
import { stageOfRequirement } from "@/lib/stage";
import { loadRequirementFacts } from "@/lib/stage-data";
import { PRIORITY, REQUIREMENT_STATUS, toOptions } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Requirements" };

const SCOPES = [
  { value: "mine", label: "Requested by me" },
  { value: "internal", label: "Internal only" },
];

export default async function RequirementsPage({ searchParams }: PageProps<"/requirements">) {
  const user = await requireRole(ROLES);
  const sp = await searchParams;
  const q = param(sp.q);
  const status = param(sp.status);
  const priority = param(sp.priority);
  const scope = param(sp.scope);
  const page = pageParam(sp.page);

  const supabase = await createClient();
  let counts = supabase.from("requirements").select("status");
  if (scope === "mine") counts = counts.eq("requested_by", user.id);
  if (scope === "internal") counts = counts.eq("is_internal", true);

  let query = supabase
    .from("requirements")
    .select(REQUIREMENT_ROW_SELECT, { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) query = query.or(`title.ilike.${ilike(q)},requirement_code.ilike.${ilike(q)}`);
  if (status) query = query.eq("status", status);
  if (priority) query = query.eq("priority", priority);
  if (scope === "mine") query = query.eq("requested_by", user.id);
  if (scope === "internal") query = query.eq("is_internal", true);
  const [{ data: rows, count }, { data: all }] = await Promise.all([query, counts]);
  const facts = await loadRequirementFacts(supabase, rows ?? [], canReadCommercial(user.roles));
  const progress = new Map([...facts].map(([id, f]) => [id, stageOfRequirement(f)]));

  const filters = compact({ priority, scope });
  const params = compact({ ...filters, q, status });

  return (
    <>
      <PageHeader
        title="Requirements"
        description="What the teams need bought. Anyone can raise one; Procurement accepts it and takes it to quotations."
        actions={<Button asChild><Link href="/requirements/new"><ACTION_ICONS.create />New requirement</Link></Button>}
      />
      <ListToolbar
        q={q}
        placeholder="Code or title"
        chips={statusChips({ path: "/requirements", statuses: (all ?? []).map((r) => r.status), map: REQUIREMENT_STATUS, active: status, keep: filters })}
        keep={compact({ status })}
        filters={[
          { name: "priority", value: priority, options: toOptions(PRIORITY), all: "All priorities" },
          { name: "scope", value: scope, options: SCOPES, all: "Everyone's" },
        ]}
      />
      {!rows?.length ? (
        <EmptyState action={Object.keys(params).length ? <Link href="/requirements" className="font-medium text-primary hover:underline">Show all</Link> : undefined}>
          {Object.keys(params).length ? "No requirements match." : "No requirements yet. Anyone can raise one."}
        </EmptyState>
      ) : (
        <div className="rounded-lg border">
          <RequirementsTable rows={rows} progress={progress} roles={user.roles} />
          <Pagination page={page} total={count ?? 0} path="/requirements" searchParams={params} />
        </div>
      )}
    </>
  );
}
