import Link from "next/link";
import { ilike, ListToolbar, param } from "@/components/list-toolbar";
import { PageHeader } from "@/components/page-header";
import { REQUIREMENT_ROW_SELECT, RequirementsTable } from "@/components/requirements-table";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/current-user";
import { ROLES } from "@/lib/auth/permissions";
import { PRIORITY, REQUIREMENT_STATUS, toOptions } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Requirements · Procurement Hub" };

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

  const supabase = await createClient();
  let query = supabase.from("requirements").select(REQUIREMENT_ROW_SELECT).order("created_at", { ascending: false }).limit(200);
  if (q) query = query.or(`title.ilike.${ilike(q)},requirement_code.ilike.${ilike(q)}`);
  if (status) query = query.eq("status", status);
  if (priority) query = query.eq("priority", priority);
  if (scope === "mine") query = query.eq("requested_by", user.id);
  if (scope === "internal") query = query.eq("is_internal", true);
  const { data: rows } = await query;

  return (
    <>
      <PageHeader
        title="Requirements"
        description="What the teams need bought. Anyone can raise one; Procurement accepts it and takes it to quotations."
        actions={<Button asChild><Link href="/requirements/new">New requirement</Link></Button>}
      />
      <ListToolbar
        q={q}
        placeholder="Code or title"
        filters={[
          { name: "status", value: status, options: toOptions(REQUIREMENT_STATUS), all: "All statuses" },
          { name: "priority", value: priority, options: toOptions(PRIORITY), all: "All priorities" },
          { name: "scope", value: scope, options: SCOPES, all: "Everyone's" },
        ]}
      />
      <RequirementsTable rows={rows ?? []} />
    </>
  );
}
