import Link from "next/link";
import { compact, ListToolbar, param } from "@/components/list-toolbar";
import { AttentionList } from "@/components/development/attention-list";
import { EventFeed } from "@/components/development/event-feed";
import { CompletionBars, FigureRow } from "@/components/development/figure-row";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { requireRole } from "@/lib/auth/current-user";
import { DEV_ROLES } from "@/lib/auth/permissions";
import { daysBetween, eventSentence, plural } from "@/lib/development";
import { dev, getDevStages, loadAttention } from "@/lib/development-data";
import { addDays, formatDate, todayJakarta } from "@/lib/format";
import { DEV_TYPES } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Development overview" };

export default async function DevelopmentOverviewPage({ searchParams }: PageProps<"/development">) {
  await requireRole(DEV_ROLES);
  const sp = await searchParams;
  const type = param(sp.type);
  const vendor = param(sp.vendor);
  const q = param(sp.q);
  const today = todayJakarta();
  const in30 = addDays(today, 30);
  const supabase = await createClient();

  const [{ data: initiatives }, stages, { data: progress }, { data: vendors }] = await Promise.all([
    supabase.from("initiatives").select("id, initiative_number, title, status, stage_code, development_type, initiative_vendors(vendor_id, status)"),
    getDevStages(),
    supabase.from("initiative_progress").select("initiative_id, milestones_done, milestones_planned, open_issues"),
    supabase.from("vendors").select("id, name, initiative_vendors!inner(id)").order("name"),
  ]);
  // Filters narrow every figure and list on the page to the same set of initiatives.
  const set = (initiatives ?? []).filter(
    (i) => (!q || `${i.initiative_number} ${i.title}`.toLowerCase().includes(q.toLowerCase())) &&
      (!type || i.development_type === type) && (!vendor || i.initiative_vendors.some((v) => v.vendor_id === vendor && v.status === "active")),
  );
  const ids = set.map((i) => i.id);
  const byId = new Map(set.map((i) => [i.id, i]));
  const scoped = ids.length ? ids : ["00000000-0000-0000-0000-000000000000"];
  const active = set.filter((i) => i.status === "active");

  const [attention, { data: milestones }, { data: sessions }, { data: tasks }, { data: events }, { count: openIssues }] = await Promise.all([
    loadAttention(supabase, scoped, { blockedMinDays: 7 }),
    supabase.from("milestones").select("id, initiative_id, title, planned_end, owner:profiles!milestones_owner_id_fkey(full_name)")
      .in("initiative_id", scoped).in("status", ["not_started", "in_progress"]).gte("planned_end", today).lte("planned_end", in30).order("planned_end"),
    supabase.from("dev_sessions").select("id, initiative_id, session_number, status, vendors(name), activities!inner(title, occurred_at)")
      .in("initiative_id", scoped).eq("status", "planned").gte("activities.occurred_at", `${today}T00:00:00+07:00`),
    supabase.from("action_items").select("id, initiative_id, title, due_date, assignee:profiles!action_items_assigned_to_fkey(full_name)")
      .in("initiative_id", scoped).not("status", "in", "(done,cancelled)").gte("due_date", today).lte("due_date", in30).order("due_date").limit(30),
    supabase.from("initiative_events").select("id, initiative_id, event_type, from_value, to_value, reason, occurred_at, actor:profiles!initiative_events_actor_id_fkey(full_name)")
      .in("initiative_id", scoped).order("occurred_at", { ascending: false }).limit(15),
    supabase.from("dev_issues").select("id", { count: "exact", head: true }).in("initiative_id", scoped).eq("kind", "issue").not("status", "in", "(resolved,closed)"),
  ]);
  const activeIds = new Set(active.map((i) => i.id));
  const pendingSessions = (sessions ?? []).filter((s) => activeIds.has(s.initiative_id));
  const list = (view: string) => `/development/initiatives?${new URLSearchParams(compact({ view, type }))}`;
  const figures = [
    { label: "Initiatives", value: set.length, href: list("all") },
    { label: "Active development", value: active.filter((i) => i.development_type !== "vendor_poc").length, href: list("active") },
    { label: "Active POC", value: active.filter((i) => i.development_type === "vendor_poc").length, href: list("poc") },
    { label: "Sessions planned", value: pendingSessions.length, href: "#due" },
    { label: "Completed", value: set.filter((i) => i.status === "completed").length, href: list("completed") },
    { label: "Overdue milestones", value: attention.filter((a) => a.kind === "overdue").length, href: "#attention", tone: "danger" as const },
    { label: "Open issues", value: openIssues ?? 0, href: "#attention", tone: "warning" as const },
    { label: "Need attention", value: new Set(attention.map((a) => a.initiative?.id)).size, href: list("attention"), tone: "danger" as const },
  ];
  const stageCounts = stages.map((s) => active.filter((i) => i.stage_code === s.code).length);
  const paused = set.filter((i) => i.status === "paused").length;

  const ref = (id: string) => byId.get(id);
  const due = [
    ...(milestones ?? []).map((m) => ({ date: m.planned_end!, kind: "Milestone", what: m.title, id: m.initiative_id, href: `${dev(m.initiative_id)}/timeline`, who: m.owner?.full_name })),
    ...pendingSessions.filter((s) => s.activities.occurred_at.slice(0, 10) <= in30)
      .map((s) => ({ date: s.activities.occurred_at.slice(0, 10), kind: "Session", what: `${s.session_number} ${s.activities.title}`, id: s.initiative_id, href: `${dev(s.initiative_id)}/sessions/${s.id}`, who: s.vendors?.name })),
    ...(tasks ?? []).filter((t) => t.initiative_id && activeIds.has(t.initiative_id))
      .map((t) => ({ date: t.due_date!, kind: "Task", what: t.title, id: t.initiative_id!, href: `/action-items/${t.id}`, who: t.assignee?.full_name })),
  ].filter((d) => activeIds.has(d.id)).sort((a, b) => a.date.localeCompare(b.date));

  const progressById = new Map((progress ?? []).map((p) => [p.initiative_id, p]));
  const completion = active
    .map((i) => ({ i, p: progressById.get(i.id) }))
    .filter((x) => (x.p?.milestones_planned ?? 0) > 0)
    .map(({ i, p }) => ({ code: i.initiative_number, name: i.title, href: `${dev(i.id)}/timeline`, done: p!.milestones_done ?? 0, planned: p!.milestones_planned ?? 0 }))
    .sort((a, b) => a.done / a.planned - b.done / b.planned);
  const stageName = (code: string | null) => stages.find((s) => s.code === code)?.name ?? code ?? "—";

  return (
    <>
      <PageHeader title="Development overview" description="Every technology initiative you can see, in one place. Each figure links to the list behind it." />
      <ListToolbar
        q={q}
        placeholder="Code or name"
        filters={[
          { name: "type", value: type, options: DEV_TYPES, all: "Any type" },
          { name: "vendor", value: vendor, options: (vendors ?? []).map((v) => ({ value: v.id, label: v.name })), all: "Any vendor" },
        ]}
      />
      {(type || vendor || q) && <p className="mb-3 text-sm"><Link href="/development" className="text-primary hover:underline">Clear filters</Link></p>}

      <div className="grid gap-10">
        <FigureRow figures={figures} />

        <Section title="Where active initiatives are" aside={paused ? `${plural(paused, "paused initiative")} not shown on the line` : undefined}>
          {/* The stations in order, each with its count of active initiatives: one list, read left to right. */}
          <ol className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-5 xl:grid-cols-10 xl:gap-x-0">
            {stages.map((s, n) => (
              <li key={s.code} className="relative grid min-w-0 gap-1 xl:pt-5">
                <span aria-hidden className="absolute top-[7px] right-0 left-0 hidden h-0.5 bg-border xl:block" />
                <span aria-hidden className={`absolute top-0.5 left-0 hidden size-3 rounded-full border-2 bg-background xl:block ${stageCounts[n] ? "border-stage-done bg-stage-done" : "border-stage-todo"}`} />
                <span className="truncate pr-2 text-xs text-muted-foreground">{s.name}</span>
                <Link href={`/development/initiatives?${new URLSearchParams(compact({ view: "active", stage: s.code, type }))}`}
                  className={`tabular w-fit text-sm font-semibold hover:underline ${stageCounts[n] ? "" : "text-muted-foreground"}`}>
                  {stageCounts[n]}<span className="sr-only"> active at {s.name}</span>
                </Link>
              </li>
            ))}
          </ol>
        </Section>

        <div className="grid gap-10 xl:grid-cols-2">
          <div id="attention">
            <Section title="Needs attention" count={attention.length}>
              <AttentionList items={attention} today={today} withInitiative showAllHref={list("attention")}
                emptyText="Nothing overdue, failing, blocked for a week or waiting for a decision." />
            </Section>
          </div>
          <div id="due">
            <Section title="Due in the next 30 days" count={due.length}>
              {!due.length ? (
                <p className="py-2 text-sm text-muted-foreground">Nothing dated in the next 30 days.</p>
              ) : (
                <ul className="divide-y text-sm">
                  {due.slice(0, 15).map((d) => (
                    <li key={`${d.kind}${d.href}${d.what}`} className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] gap-3 py-2">
                      <span className="tabular text-xs text-muted-foreground">{formatDate(d.date)}</span>
                      <span className="min-w-0">
                        <span className="text-xs text-muted-foreground">{d.kind} · </span>
                        <Link href={d.href} className="hover:underline">{d.what}</Link>
                        <span className="block text-xs text-muted-foreground"><span className="font-mono">{ref(d.id)?.initiative_number}</span> {ref(d.id)?.title}</span>
                      </span>
                      <span className="text-right text-xs text-muted-foreground">
                        {d.who ?? ""}
                        <span className="tabular block">{d.date === today ? "today" : `in ${plural(daysBetween(today, d.date), "day")}`}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>
          <Section title="Milestone completion" aside="Active initiatives, furthest behind first">
            <CompletionBars rows={completion} />
          </Section>
          <Section title="Recent activity">
            <EventFeed
              emptyText="No history yet."
              events={(events ?? []).map((e) => ({
                key: `e${e.id}`,
                at: e.occurred_at,
                sentence: eventSentence(e, stageName),
                actor: e.actor?.full_name,
                initiative: ref(e.initiative_id) && { code: ref(e.initiative_id)!.initiative_number, href: dev(e.initiative_id) },
              }))}
            />
          </Section>
        </div>
      </div>
    </>
  );
}
