import Link from "next/link";
import { Lock } from "lucide-react";
import { ACTION_ICONS } from "@/components/icons";
import { compact, ListToolbar, param } from "@/components/list-toolbar";
import { EmptyListRow } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PAGE_SIZE, Pagination, pageParam } from "@/components/pagination";
import { StageLine } from "@/components/stage-line";
import { Status } from "@/components/status";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { CAN, DEV_ROLES, hasAnyRole } from "@/lib/auth/permissions";
import { daysBetween, devStage, plural, type AttentionItem } from "@/lib/development";
import { dev, getDevStages, loadAttention } from "@/lib/development-data";
import { formatDate, todayJakarta } from "@/lib/format";
import { ATTENTION, DEV_TYPES, INITIATIVE_STATUS, labelOf } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Initiatives" };

const VIEWS = [
  { value: "mine", label: "Mine" },
  { value: "attention", label: "Needs attention" },
  { value: "active", label: "Active" },
  { value: "poc", label: "POC" },
  { value: "paused", label: "Paused" },
  { value: "completed", label: "Completed" },
  { value: "all", label: "All" },
];

export default async function InitiativesPage({ searchParams }: PageProps<"/development/initiatives">) {
  const user = await requireRole(DEV_ROLES);
  const sp = await searchParams;
  const teamRole = hasAnyRole(user.roles, CAN.createInitiatives);
  const view = param(sp.view) || (teamRole ? "mine" : "active");
  const q = param(sp.q).toLowerCase();
  const type = param(sp.type);
  const stage = param(sp.stage);
  const page = pageParam(sp.page);
  const today = todayJakarta();
  const supabase = await createClient();

  const [{ data: rows }, { data: memberships }, { data: progress }, stages, attention] = await Promise.all([
    supabase
      .from("initiatives")
      .select("id, initiative_number, title, development_type, status, stage_code, is_restricted, project_owner_id, rnd_owner_id, technical_pic_id, " +
        "technology_categories(name), project_owner:profiles!initiatives_project_owner_id_fkey(full_name), rnd_owner:profiles!initiatives_rnd_owner_id_fkey(full_name), " +
        "technical_pic:profiles!initiatives_technical_pic_id_fkey(full_name), initiative_vendors(status, vendors(name))")
      .order("created_at", { ascending: false })
      .returns<Row[]>(),
    supabase.from("initiative_members").select("initiative_id").eq("user_id", user.id),
    supabase.from("initiative_progress").select("initiative_id, milestones_done, milestones_planned, mandatory_passed, mandatory_total, next_milestone_id"),
    getDevStages(),
    loadAttention(supabase, null),
  ]);
  const all = rows ?? [];
  const mine = new Set((memberships ?? []).map((m) => m.initiative_id));
  for (const r of all) if ([r.project_owner_id, r.rnd_owner_id, r.technical_pic_id].includes(user.id)) mine.add(r.id);
  const worst = new Map<string, AttentionItem>();
  for (const a of attention) if (a.initiative && !worst.has(a.initiative.id)) worst.set(a.initiative.id, a);
  const prog = new Map((progress ?? []).map((p) => [p.initiative_id, p]));
  const nextIds = (progress ?? []).map((p) => p.next_milestone_id).filter((x): x is string => !!x);
  const { data: nextMs } = nextIds.length
    ? await supabase.from("milestone_overview").select("id, title, planned_end, is_overdue, blocked_by").in("id", nextIds)
    : { data: [] };
  const nextById = new Map((nextMs ?? []).map((m) => [m.id, m]));

  const inView = (r: Row, v: string) =>
    v === "mine" ? mine.has(r.id)
    : v === "attention" ? worst.has(r.id)
    : v === "active" ? r.status === "active"
    : v === "poc" ? r.status === "active" && r.development_type === "vendor_poc"
    : v === "paused" ? r.status === "paused"
    : v === "completed" ? r.status === "completed"
    : true;
  const matches = (r: Row) =>
    (!q || `${r.initiative_number} ${r.title} ${r.initiative_vendors.map((v) => v.vendors?.name).join(" ")}`.toLowerCase().includes(q)) &&
    (!type || r.development_type === type) &&
    (!stage || r.stage_code === stage);
  const filtered = all.filter((r) => inView(r, view) && matches(r));
  // Problems first, then the nearest next milestone.
  const sorted = filtered.sort((a, b) => {
    const wa = worst.has(a.id) ? 0 : 1;
    const wb = worst.has(b.id) ? 0 : 1;
    const da = nextById.get(prog.get(a.id)?.next_milestone_id ?? "")?.planned_end ?? "9999";
    const db = nextById.get(prog.get(b.id)?.next_milestone_id ?? "")?.planned_end ?? "9999";
    return wa - wb || da.localeCompare(db);
  });
  const pageRows = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const keep = compact({ q: param(sp.q), type, stage });
  const chips = VIEWS.map((v) => {
    const params = new URLSearchParams({ ...keep, view: v.value });
    return { label: v.label, href: `/development/initiatives?${params}`, count: all.filter((r) => inView(r, v.value) && matches(r)).length, active: v.value === view };
  });
  const stageNames = stages.map((s) => s.name);

  return (
    <>
      <PageHeader
        title="Initiatives"
        description="Technology being explored or developed: who owns it, where it is, and what needs attention."
        actions={teamRole && <Link href="/development/initiatives/new" className={buttonVariants()}><ACTION_ICONS.create />New initiative</Link>}
      />
      <ListToolbar
        q={param(sp.q)}
        placeholder="Code, name or vendor"
        chips={chips}
        keep={{ view }}
        filters={[
          { name: "type", value: type, options: DEV_TYPES, all: "Any type" },
          { name: "stage", value: stage, options: stages.map((s) => ({ value: s.code, label: s.name })), all: "Any stage" },
        ]}
      />
      <div className="rounded-lg border">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Initiative</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Where it is</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead>Next milestone</TableHead>
                <TableHead>Attention</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!pageRows.length && (
                <EmptyListRow colSpan={7} noun="initiatives" filtered={!!(q || type || stage) || (view !== "all" && all.length > 0)} path="/development/initiatives?view=all" />
              )}
              {pageRows.map((r) => {
                const p = prog.get(r.id);
                const m = nextById.get(p?.next_milestone_id ?? "");
                const a = worst.get(r.id);
                const owner = r.technical_pic ?? r.rnd_owner ?? r.project_owner;
                return (
                  <TableRow key={r.id}>
                    <TableCell className="align-top">
                      <Link href={dev(r.id)} className="font-mono font-medium text-primary hover:underline">{r.initiative_number}</Link>
                    </TableCell>
                    <TableCell className="min-w-48 max-w-xs align-top whitespace-normal">
                      <Link href={dev(r.id)} className="font-medium hover:underline">{r.title}</Link>
                      <span className="block text-xs text-muted-foreground">
                        {[labelOf(DEV_TYPES, r.development_type), r.technology_categories?.name].filter(Boolean).join(" · ")}
                        {r.is_restricted && <span className="ml-1.5 inline-flex items-center gap-1"><Lock aria-hidden className="size-3" />Restricted</span>}
                      </span>
                    </TableCell>
                    <TableCell className="align-top">
                      {owner?.full_name ?? "—"}
                      {r.technical_pic && r.technical_pic !== owner && <span className="block text-xs text-muted-foreground">PIC {r.technical_pic.full_name}</span>}
                    </TableCell>
                    <TableCell className="align-top">
                      {r.status === "active" || r.status === "completed" || r.status === "cancelled" ? (
                        <StageLine stage={devStage(r.stage_code, r.status, stages)} stations={stageNames} />
                      ) : (
                        <Status map={INITIATIVE_STATUS} value={r.status} />
                      )}
                    </TableCell>
                    <TableCell className="tabular align-top">
                      {p?.milestones_planned ? `${p.milestones_done} / ${p.milestones_planned} milestones` : <span className="text-muted-foreground">No milestones</span>}
                      {!!p?.mandatory_total && <span className="block text-xs text-muted-foreground">{p.mandatory_passed} / {p.mandatory_total} criteria</span>}
                    </TableCell>
                    <TableCell className="max-w-56 align-top whitespace-normal">
                      {m ? (
                        <>
                          <span className="block truncate">{m.title}</span>
                          <span className={`tabular block text-xs ${m.is_overdue ? "text-tone-danger-fg" : "text-muted-foreground"}`}>
                            {m.planned_end ? (m.is_overdue ? `${plural(daysBetween(m.planned_end, today), "day")} late` : formatDate(m.planned_end)) : "No date"}
                          </span>
                        </>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-56 align-top whitespace-normal">
                      {a ? (
                        <span className="grid gap-1">
                          <Status map={ATTENTION} value={a.kind} />
                          <span className="truncate text-xs text-muted-foreground">{a.problem}</span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        <Pagination page={page} total={sorted.length} path="/development/initiatives" searchParams={compact({ ...keep, view })} />
      </div>
    </>
  );
}

type Person = { full_name: string } | null;
type Row = {
  id: string;
  initiative_number: string;
  title: string;
  development_type: string;
  status: string;
  stage_code: string;
  is_restricted: boolean;
  project_owner_id: string | null;
  rnd_owner_id: string | null;
  technical_pic_id: string | null;
  technology_categories: { name: string } | null;
  project_owner: Person;
  rnd_owner: Person;
  technical_pic: Person;
  initiative_vendors: { status: string; vendors: { name: string } | null }[];
};
