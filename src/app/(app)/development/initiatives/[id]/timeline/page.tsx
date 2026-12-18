import Link from "next/link";
import { EventFeed } from "@/components/development/event-feed";
import { PlanStrip } from "@/components/development/plan-strip";
import { Field, SelectField, TextAreaField } from "@/components/form-fields";
import { ActionsMenu, FormPanel, type PanelForm } from "@/components/form-panel";
import { ACTION_ICONS } from "@/components/icons";
import { Section } from "@/components/section";
import { Status } from "@/components/status";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyRow } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { eventSentence } from "@/lib/development";
import { dev, getInitiative, loadAttention } from "@/lib/development-data";
import { formatDate, todayJakarta } from "@/lib/format";
import { ALL_ACTIVITY_TYPES, labelOf, MILESTONE_STATUS } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { addDependency, addMilestone, removeDependency, replanMilestone, setMilestoneStatus, updateMilestone } from "../../../actions";
import { formOptions, MilestoneFields } from "../../../fields";
import { InitiativeHeader } from "../initiative-header";

export const metadata = { title: "Timeline" };

const HISTORY_FILTERS = [
  { value: "", label: "All" },
  { value: "stage", label: "Stage and status" },
  { value: "milestones", label: "Milestones" },
  { value: "sessions", label: "Sessions" },
  { value: "decisions", label: "Decisions" },
  { value: "logs", label: "Logs" },
];
const FILTER_TYPES: Record<string, string[]> = {
  stage: ["created", "status_changed", "stage_changed", "reopened"],
  milestones: ["milestone_replanned", "milestone_completed"],
  sessions: ["session_evaluated", "result_amended"],
  decisions: ["acceptance_requested", "acceptance_decided", "handed_over"],
};

export default async function TimelinePage({ params, searchParams }: PageProps<"/development/initiatives/[id]/timeline">) {
  const { id } = await params;
  const sp = await searchParams;
  const show = typeof sp.history === "string" ? sp.history : "";
  const data = await getInitiative(id);
  const { initiative: i, isOwner, isTeam, user, open, stages } = data;
  const supabase = await createClient();
  const today = todayJakarta();
  const base = dev(id);

  const [attention, { data: rows }, { data: deps }, { data: events }, { data: logs }, options, { data: docs }] = await Promise.all([
    loadAttention(supabase, [id]),
    supabase.from("milestone_overview").select("*").eq("initiative_id", id).order("sort_order"),
    supabase.from("milestone_dependencies").select("milestone_id, depends_on_id, milestones!milestone_dependencies_milestone_id_fkey!inner(initiative_id)").eq("milestones.initiative_id", id),
    supabase.from("initiative_events").select("id, event_type, from_value, to_value, reason, ref_id, occurred_at, actor:profiles!initiative_events_actor_id_fkey(full_name)")
      .eq("initiative_id", id).order("occurred_at", { ascending: false }),
    supabase.from("activities").select("id, title, activity_type, occurred_at, creator:profiles!activities_created_by_fkey(full_name)")
      .eq("initiative_id", id).neq("activity_type", "demo_session").order("occurred_at", { ascending: false }),
    isTeam ? formOptions(supabase, id) : Promise.resolve(null),
    isTeam ? supabase.from("documents").select("id, file_name, related_milestone_id").eq("initiative_id", id).eq("status", "active").order("created_at", { ascending: false }) : Promise.resolve({ data: null }),
  ]);
  const [{ data: owners }, { data: descriptions }] = await Promise.all([
    supabase.from("profiles").select("id, full_name").in("id", [...new Set((rows ?? []).map((m) => m.owner_id!))]),
    supabase.from("milestones").select("id, description").eq("initiative_id", id),
  ]);
  const description = new Map((descriptions ?? []).map((d) => [d.id, d.description]));
  const ownerName = new Map((owners ?? []).map((o) => [o.id, o.full_name]));
  const code = new Map((rows ?? []).map((m, n) => [m.id!, `M${n + 1}`]));
  const name = new Map((rows ?? []).map((m) => [m.id!, `${code.get(m.id!)} ${m.title}`]));
  const stageName = (c: string | null) => stages.find((s) => s.code === c)?.name ?? c ?? "—";
  const dates = (rows ?? []).flatMap((m) => [m.planned_start, m.planned_end, m.baseline_end, m.actual_end]).filter((d): d is string => !!d);
  const range = {
    start: [i.start_date, ...dates].filter((d): d is string => !!d).sort()[0] ?? today,
    end: [i.target_completion_date, ...dates, today].filter((d): d is string => !!d).sort().at(-1) ?? today,
  };

  const rowActions = (m: NonNullable<typeof rows>[number]): (PanelForm & { key: string; label: string })[] => {
    const mine = m.owner_id === user.id;
    if (!open || !(isTeam || mine)) return [];
    const can = isOwner || mine;
    const items: (PanelForm & { key: string; label: string })[] = [];
    const mid = m.id!;
    const status = (s: string, title: string, submitLabel: string, children: React.ReactNode, description?: string) => ({
      kind: "dialog" as const, title, submitLabel, description, action: setMilestoneStatus.bind(null, id, mid, s), children,
    });
    if (can && m.status === "not_started") items.push({ key: "start", label: "Start", ...status("in_progress", `Start ${name.get(mid)}`, "Start", null) });
    if (can && (m.status === "not_started" || m.status === "in_progress")) {
      items.push({
        key: "done", label: "Mark done",
        ...status("done", `Mark ${name.get(mid)} done`, "Mark done",
          <>
            <Field label="Actual end" name="actual_end" type="date" defaultValue={today} max={today} />
            {m.evidence_required && (
              <SelectField label="Evidence file" name="evidence_id" placeholder="Choose (or an evaluated session for it counts)"
                options={(docs ?? []).map((d) => ({ value: d.id, label: d.file_name }))} />
            )}
            <TextAreaField label="Note" name="note" rows={2} />
          </>,
          m.evidence_required ? "This milestone needs evidence: link a file from the Documents page, or evaluate a session for it." : undefined),
      });
    }
    if (isOwner && (m.status === "not_started" || m.status === "in_progress")) {
      items.push({ key: "skip", label: "Skip", ...status("skipped", `Skip ${name.get(mid)}`, "Skip milestone", <TextAreaField label="Reason" name="note" rows={2} required />, "A skipped milestone leaves the progress figures.") });
    }
    if (isOwner && (m.status === "done" || m.status === "skipped")) {
      items.push({ key: "reopen", label: "Reopen", ...status(m.status === "done" ? "in_progress" : "not_started", `Reopen ${name.get(mid)}`, "Reopen", <TextAreaField label="Reason" name="note" rows={2} required />) });
    }
    if (can && m.status !== "done" && m.status !== "skipped") {
      items.push({
        key: "replan", label: m.planned_end ? "Re-plan" : "Set dates", kind: "dialog", title: `${m.planned_end ? "Re-plan" : "Plan"} ${name.get(mid)}`, submitLabel: "Save dates",
        action: replanMilestone.bind(null, id, mid),
        description: m.baseline_end ? `Baseline end ${formatDate(m.baseline_end)} stays for the slip. A new end date needs a reason.` : "The first planned end becomes the baseline.",
        children: (
          <>
            <Field label="Planned start" name="planned_start" type="date" defaultValue={m.planned_start ?? ""} />
            <Field label="Planned end" name="planned_end" type="date" defaultValue={m.planned_end ?? ""} required />
            <TextAreaField label="Reason" name="reason" rows={2} />
          </>
        ),
      });
    }
    if (isTeam && options) {
      items.push({
        key: "edit", label: "Edit", kind: "sheet", title: `Edit ${name.get(mid)}`, submitLabel: "Save", action: updateMilestone.bind(null, id, mid),
        children: <MilestoneFields value={{ ...m, description: description.get(mid) ?? null, title: m.title!, owner_id: m.owner_id!, weight: Number(m.weight), evidence_required: !!m.evidence_required }} people={options.people} stages={options.stages} />,
      });
      const others = (rows ?? []).filter((o) => o.id !== mid);
      if (others.length) {
        items.push({
          key: "dep", label: "Add dependency", kind: "dialog", title: `${name.get(mid)} waits for…`, submitLabel: "Add dependency", action: addDependency.bind(null, id, mid),
          children: <SelectField label="Milestone" name="depends_on" options={others.map((o) => ({ value: o.id!, label: name.get(o.id!)! }))} placeholder="Choose" required />,
        });
      }
    }
    return items;
  };

  const types = FILTER_TYPES[show];
  const feed = [
    ...(show === "logs" ? [] : (events ?? []).filter((e) => !types || types.includes(e.event_type)).map((e) => ({
      key: `e${e.id}`, at: e.occurred_at, sentence: eventSentence(e, stageName, name.get(e.ref_id ?? "")), actor: e.actor?.full_name,
    }))),
    ...(show && show !== "logs" ? [] : (logs ?? []).map((l) => ({
      key: `log-${l.id}`, at: l.occurred_at,
      sentence: <><span className="text-muted-foreground">{labelOf(ALL_ACTIVITY_TYPES, l.activity_type)}: </span><Link href={`${base}/logs#log-${l.id}`} className="hover:underline">{l.title}</Link></>,
      actor: l.creator?.full_name,
    }))),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <>
      <InitiativeHeader data={data} current="timeline" attention={attention}
        actions={isTeam && open && options && (
          <FormPanel trigger="Add milestone" icon={<ACTION_ICONS.create />} kind="sheet" title="Add a milestone" submitLabel="Add milestone" action={addMilestone.bind(null, id)}>
            <MilestoneFields people={options.people} stages={options.stages} milestones={options.milestones} defaultOwner={user.id} />
          </FormPanel>
        )}
      />
      <div className="grid gap-10">
        <Section title="Plan" count={rows?.length ?? 0} aside="Slip counts from the first planned end (baseline)">
          <div className="rounded-lg border">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Milestone</TableHead>
                    <TableHead>Owner</TableHead>
                    <TableHead>Planned</TableHead>
                    <TableHead>Actual</TableHead>
                    <TableHead>Slip</TableHead>
                    <TableHead className="hidden w-1/4 xl:table-cell"><span className="sr-only">Plan strip</span></TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead><span className="sr-only">Actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!rows?.length && <EmptyRow colSpan={8}>{isTeam ? "No milestones yet. Add the first one." : "No milestones yet. Only the initiative team can add them."}</EmptyRow>}
                  {(rows ?? []).map((m) => {
                    const waits = (deps ?? []).filter((d) => d.milestone_id === m.id);
                    const state = m.is_overdue ? "overdue" : (m.status as "done" | "in_progress" | "not_started" | "skipped");
                    return (
                      <TableRow key={m.id}>
                        <TableCell className="max-w-72 align-top whitespace-normal">
                          <span className="font-mono text-xs text-muted-foreground">{code.get(m.id!)}</span> <span className="font-medium">{m.title}</span>
                          <span className="block text-xs text-muted-foreground">
                            {[m.stage_code && stageName(m.stage_code), m.evidence_required && "needs evidence", Number(m.weight) !== 1 && `weight ${Number(m.weight)}`].filter(Boolean).join(" · ")}
                          </span>
                          {waits.length > 0 && (
                            <span className="flex flex-wrap items-center gap-1 text-xs">
                              <span className={m.blocked_by ? "text-tone-warning-fg" : "text-muted-foreground"}>{m.blocked_by ? "Waiting on" : "After"}</span>
                              {waits.map((d) => (
                                <span key={d.depends_on_id} className="inline-flex items-center">
                                  {code.get(d.depends_on_id)}
                                  {isTeam && open && (
                                    <form action={removeDependency.bind(null, id, m.id!, d.depends_on_id)}>
                                      <Button type="submit" variant="ghost" size="sm" className="h-5 px-1 text-xs" aria-label={`Remove dependency on ${code.get(d.depends_on_id)}`}>×</Button>
                                    </form>
                                  )}
                                </span>
                              ))}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="align-top">{ownerName.get(m.owner_id!) ?? "—"}</TableCell>
                        <TableCell className="tabular align-top whitespace-nowrap">
                          {m.planned_end ? `${m.planned_start ? `${formatDate(m.planned_start)} – ` : ""}${formatDate(m.planned_end)}` : <span className="text-muted-foreground">Not planned</span>}
                          {m.baseline_end && m.baseline_end !== m.planned_end && <span className="block text-xs text-muted-foreground">baseline {formatDate(m.baseline_end)}</span>}
                        </TableCell>
                        <TableCell className="tabular align-top whitespace-nowrap">{formatDate(m.actual_end) || "—"}</TableCell>
                        <TableCell className={`tabular align-top whitespace-nowrap ${m.slip_days ? "text-tone-danger-fg" : ""}`}>
                          {m.slip_days == null ? "—" : m.slip_days === 0 ? "On time" : `${m.slip_days} d`}
                        </TableCell>
                        <TableCell className="hidden align-middle xl:table-cell">
                          <PlanStrip range={range} start={m.planned_start} end={m.planned_end} baselineEnd={m.baseline_end} actualEnd={m.actual_end} today={today} state={state} />
                        </TableCell>
                        <TableCell className="align-top">
                          <Status map={MILESTONE_STATUS} value={m.status!} />
                          {m.is_overdue && <span className="block text-xs text-tone-danger-fg">Overdue</span>}
                          {m.status_note && (m.status === "skipped" || m.status === "in_progress") && <span className="block max-w-40 truncate text-xs text-muted-foreground" title={m.status_note}>{m.status_note}</span>}
                        </TableCell>
                        <TableCell className="text-right align-top">
                          <ActionsMenu size="sm" label={`Actions for ${name.get(m.id!)}`} items={rowActions(m)} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
        </Section>

        <div id="history">
          <Section title="History" count={feed.length}>
            <nav aria-label="History filter" className="flex flex-wrap gap-1.5">
              {HISTORY_FILTERS.map((f) => (
                <Link key={f.value} href={`${base}/timeline${f.value ? `?history=${f.value}` : ""}#history`} aria-current={show === f.value ? "page" : undefined}
                  className={`inline-flex h-7 items-center rounded-full border px-3 text-xs ${show === f.value ? "border-foreground bg-foreground text-background" : "hover:bg-accent"}`}>
                  {f.label}
                </Link>
              ))}
            </nav>
            <EventFeed events={feed} groupBy="month" emptyText="Nothing recorded yet." />
          </Section>
        </div>
      </div>
    </>
  );
}
