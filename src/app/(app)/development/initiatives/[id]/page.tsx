import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { AttentionList } from "@/components/development/attention-list";
import { EventFeed } from "@/components/development/event-feed";
import { ProgressFigures } from "@/components/development/progress-figures";
import { ReadinessChecklist } from "@/components/development/readiness-checklist";
import { DecisionStamp } from "@/components/decision-stamp";
import { Field, SelectField, TextAreaField } from "@/components/form-fields";
import { ActionsMenu, FormPanel, type PanelForm } from "@/components/form-panel";
import { Code } from "@/components/code";
import { Facts, Section } from "@/components/section";
import { Status } from "@/components/status";
import { Button } from "@/components/ui/button";
import { daysBetween, eventSentence, plural, readinessChecks, type Readiness } from "@/lib/development";
import { dev, getInitiative, loadAttention, mainOwner } from "@/lib/development-data";
import { addDays, formatDate, formatStampDate, todayJakarta } from "@/lib/format";
import {
  ACCEPTANCE_DECISIONS,
  DEV_TYPES,
  labelOf,
  MILESTONE_STATUS,
  OUTCOMES,
  PRIORITY,
  SESSION_STATUS,
  VENDOR_ROLES,
} from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import {
  addLoan,
  addMember,
  addRecordLink,
  addVendor,
  createLog,
  decideAcceptance,
  moveStage,
  recordHandover,
  removeMember,
  removeRecordLink,
  requestAcceptance,
  returnLoan,
  setInitiativeStatus,
  updateInitiative,
  withdrawVendor,
} from "../../actions";
import { formOptions, InitiativeDetailsFields, LoanFields, LogFields, VendorFields } from "../../fields";
import { InitiativeHeader, LogIcon } from "./initiative-header";

export async function generateMetadata({ params }: PageProps<"/development/initiatives/[id]">): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("initiatives").select("initiative_number, title").eq("id", id).maybeSingle();
  return { title: data ? `${data.initiative_number} · ${data.title}` : "Initiative" };
}

export default async function InitiativeSummaryPage({ params, searchParams }: PageProps<"/development/initiatives/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const data = await getInitiative(id);
  const { initiative: i, user, isOwner, isTeam, isApprover, isProcurement, open, stages, progress } = data;
  const supabase = await createClient();
  const today = todayJakarta();
  const base = dev(id);
  const weekAgo = addDays(today, -7);
  const stageOrder = (code: string) => stages.find((s) => s.code === code)?.sort_order ?? 0;
  const showReadiness = stageOrder(i.stage_code) >= stageOrder("evaluation") || !!data.acceptanceRequestedAt;

  const [attention, { data: milestones }, { data: events }, { data: recentLogs }, { data: dueTasks }, { data: sessions }, { data: links },
    { data: decision }, { data: loans }, { data: handovers }, readiness, options, { data: allVendors }, { data: docs }, linkTargets] = await Promise.all([
    loadAttention(supabase, [id]),
    supabase.from("milestones").select("id, title, status, planned_end, sort_order, owner:profiles!milestones_owner_id_fkey(full_name)").eq("initiative_id", id).order("sort_order"),
    supabase.from("initiative_events").select("id, event_type, from_value, to_value, reason, ref_id, occurred_at, actor:profiles!initiative_events_actor_id_fkey(full_name)")
      .eq("initiative_id", id).order("occurred_at", { ascending: false }).limit(40),
    supabase.from("activities").select("id, title, activity_type, occurred_at, creator:profiles!activities_created_by_fkey(full_name)")
      .eq("initiative_id", id).neq("activity_type", "demo_session").gte("occurred_at", `${weekAgo}T00:00:00+07:00`).order("occurred_at", { ascending: false }),
    supabase.from("action_items").select("id, title, due_date, status, assignee:profiles!action_items_assigned_to_fkey(full_name)")
      .eq("initiative_id", id).not("status", "in", "(done,cancelled)").gte("due_date", today).lte("due_date", addDays(today, 14)).order("due_date"),
    supabase.from("dev_sessions").select("id, session_number, status, vendors(name), activities!inner(title, occurred_at)").eq("initiative_id", id),
    supabase.from("initiative_links").select("id, note, projects(id, project_code, name), requirements(id, requirement_code, title), rfqs(id, rfq_number), quotations(id, vendor_quotation_number), purchase_requests(id, pr_number), purchase_orders(id, po_number, status), assets(id, serial_number)").eq("initiative_id", id),
    supabase.from("acceptance_decisions").select("decision, conditions, reason, decided_at, evidence_document_id, decider:profiles!acceptance_decisions_decided_by_fkey(full_name)")
      .eq("initiative_id", id).is("superseded_at", null).maybeSingle(),
    supabase.from("loaned_items").select("id, description, serial_number, quantity, received_on, return_due, returned_on, vendors(name)").eq("initiative_id", id).order("received_on"),
    supabase.from("handovers").select("id, recipient_type, recipient_name, handover_date, note, projects(project_code, name), departments(name)").eq("initiative_id", id),
    showReadiness ? supabase.rpc("initiative_readiness", { p_id: id }).then((r) => r.data as unknown as Readiness | null) : Promise.resolve(null),
    isTeam || isOwner || isProcurement ? formOptions(supabase, id) : Promise.resolve(null),
    isTeam || isProcurement ? supabase.from("vendors").select("id, name").eq("status", "active").order("name") : Promise.resolve({ data: null }),
    isApprover ? supabase.from("documents").select("id, file_name").eq("initiative_id", id).eq("status", "active").order("created_at", { ascending: false }) : Promise.resolve({ data: null }),
    isTeam || isProcurement ? linkOptions(supabase, isProcurement) : Promise.resolve([]),
  ]);

  // Records the history refers to, by id, so its sentences can name them.
  const msName = new Map((milestones ?? []).map((m, n) => [m.id, `M${n + 1} ${m.title}`]));
  const sessionName = new Map((sessions ?? []).map((s) => [s.id, s.session_number]));
  const stageName = (code: string | null) => stages.find((s) => s.code === code)?.name ?? code ?? "—";
  const feed = [
    ...(events ?? []).filter((e) => e.occurred_at >= `${weekAgo}`).map((e) => ({
      key: `e${e.id}`,
      at: e.occurred_at,
      sentence: eventSentence(e, stageName, msName.get(e.ref_id ?? "") ?? sessionName.get(e.ref_id ?? "")),
      actor: e.actor?.full_name,
    })),
    ...(recentLogs ?? []).map((l) => ({
      key: `log-${l.id}`,
      at: l.occurred_at,
      sentence: <Link href={`${base}/logs#log-${l.id}`} className="hover:underline">{l.title}</Link>,
      actor: l.creator?.full_name,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  // Next: a pending decision, else an overdue milestone, else the next session, else the next free milestone.
  const overdue = (milestones ?? []).filter((m) => m.planned_end && m.planned_end < today && ["not_started", "in_progress"].includes(m.status));
  const upcomingSession = (sessions ?? []).filter((s) => s.status === "planned" && s.activities.occurred_at >= today)
    .sort((a, b) => a.activities.occurred_at.localeCompare(b.activities.occurred_at))[0];
  const nextMilestone = (milestones ?? []).find((m) => m.id === progress?.next_milestone_id);
  let next: string | null = null;
  if (i.status === "active") {
    if (data.acceptanceRequestedAt) next = "Awaiting the acceptance decision · Management";
    else if (overdue[0]) next = `${msName.get(overdue[0].id)} · ${plural(daysBetween(overdue[0].planned_end!, today), "day")} late · ${overdue[0].owner?.full_name ?? "—"}`;
    else if (upcomingSession) next = `${upcomingSession.activities.title}${upcomingSession.vendors ? ` with ${upcomingSession.vendors.name}` : ""} · ${formatDate(upcomingSession.activities.occurred_at.slice(0, 10))}`;
    else if (nextMilestone) next = `${msName.get(nextMilestone.id)}${nextMilestone.planned_end ? ` · due ${formatDate(nextMilestone.planned_end)}` : ""} · ${nextMilestone.owner?.full_name ?? "—"}`;
  }
  const lastStatus = (events ?? []).find((e) => e.event_type === "status_changed");

  const due = [
    ...(milestones ?? []).filter((m) => m.planned_end && m.planned_end >= today && m.planned_end <= addDays(today, 14) && ["not_started", "in_progress"].includes(m.status))
      .map((m) => ({ date: m.planned_end!, what: msName.get(m.id)!, kind: "Milestone", href: `${base}/timeline`, who: m.owner?.full_name })),
    ...(dueTasks ?? []).map((t) => ({ date: t.due_date!, what: t.title, kind: "Task", href: `/action-items/${t.id}`, who: t.assignee?.full_name })),
    ...(sessions ?? []).filter((s) => s.status === "planned" && s.activities.occurred_at.slice(0, 10) >= today && s.activities.occurred_at.slice(0, 10) <= addDays(today, 14))
      .map((s) => ({ date: s.activities.occurred_at.slice(0, 10), what: `${s.session_number} ${s.activities.title}`, kind: "Session", href: `${base}/sessions/${s.id}`, who: s.vendors?.name })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const checks = readiness ? readinessChecks(readiness, base) : null;
  const accepted = decision && decision.decision !== "rejected";
  const ownerPeople = [
    i.project_owner && { id: i.project_owner.id, name: i.project_owner.full_name, role: "Project owner" },
    i.rnd_owner && { id: i.rnd_owner.id, name: i.rnd_owner.full_name, role: "R&D owner" },
    i.technical_pic && { id: i.technical_pic.id, name: i.technical_pic.full_name, role: "Technical PIC" },
  ].filter((x): x is { id: string; name: string; role: string } => !!x);
  const ownerIds = new Set(ownerPeople.map((o) => o.id));

  // Header actions: only what this viewer may do (03_UI_UX_SPECIFICATION.md §4).
  const status = (s: string, title: string, description: string, submitLabel: string, fields: React.ReactNode, variant?: "destructive"): PanelForm => ({
    title, description, submitLabel, submitVariant: variant, kind: "dialog", action: setInitiativeStatus.bind(null, id, s), children: fields,
  });
  const reason = (label = "Reason") => <TextAreaField label={label} name="reason" rows={2} required />;
  const menu: (PanelForm & { key: string; label: string })[] = [];
  if (isOwner && i.status === "active") {
    menu.push({
      key: "stage", label: "Move stage", kind: "dialog", title: "Move stage", submitLabel: "Move stage", action: moveStage.bind(null, id),
      description: `Now at ${stageName(i.stage_code)}. Moving back needs a reason; every move is on the history.`,
      children: (
        <>
          <SelectField label="To stage" name="stage" options={stages.filter((s) => s.is_active && s.code !== i.stage_code).map((s) => ({ value: s.code, label: s.name }))} placeholder="Choose" required />
          <TextAreaField label="Reason" name="reason" rows={2} />
        </>
      ),
    });
    menu.push({ key: "pause", label: "Pause", ...status("paused", "Pause this initiative", "Paused initiatives get no reminders and their overdue items wait.", "Pause", reason()) });
  }
  if (isOwner && i.status === "paused") menu.push({ key: "resume", label: "Resume", ...status("active", "Resume this initiative", "Reminders start again.", "Resume", reason()) });
  if (isOwner && i.status === "active" && ["evaluation", "acceptance"].includes(i.stage_code) && !data.acceptanceRequestedAt) {
    menu.push({
      key: "request", label: "Request acceptance", kind: "dialog", title: "Request acceptance", submitLabel: "Request acceptance", action: requestAcceptance.bind(null, id),
      description: "Management is notified and records the decision. The readiness check is advisory.",
      children: (
        <>
          {checks && <ReadinessChecklist checks={checks} />}
          <TextAreaField label="Note for management" name="note" rows={2} />
        </>
      ),
    });
  }
  if (isApprover && i.status === "active") {
    menu.push({
      key: "decide", label: "Record decision", kind: "dialog", title: "Record the acceptance decision", submitLabel: "Record decision", action: decideAcceptance.bind(null, id),
      description: "The readiness check is saved with the decision. Each condition (one per line) becomes a task for the technical PIC.",
      children: (
        <>
          {checks && <ReadinessChecklist checks={checks} />}
          <SelectField label="Decision" name="decision" options={ACCEPTANCE_DECISIONS} placeholder="Choose" required />
          <TextAreaField label="Conditions (one per line)" name="conditions" rows={3} />
          <TextAreaField label="Reason (needed to reject)" name="reason" rows={2} />
          <SelectField label="Signed document" name="document_id" options={(docs ?? []).map((d) => ({ value: d.id, label: d.file_name }))} placeholder="None" />
        </>
      ),
    });
  }
  if (isOwner && i.status === "active" && accepted && options) {
    menu.push({
      key: "handover", label: "Record handover", kind: "sheet", title: "Record the handover", submitLabel: "Record handover", action: recordHandover.bind(null, id),
      description: "Moves the initiative to the Handover stage. Complete it afterwards with its outcome.",
      children: (
        <div className="grid gap-4">
          <SelectField label="Handed over to" name="recipient_type" options={[{ value: "project", label: "A project" }, { value: "client", label: "A client" }, { value: "internal_team", label: "An internal team" }]} required />
          <SelectField label="Project" name="project_id" options={linkTargets.filter((t) => t.value.startsWith("project_id:")).map((t) => ({ value: t.value.slice(11), label: t.label }))} placeholder="None" />
          <SelectField label="Department" name="department_id" options={options.departments} placeholder="None" />
          <Field label="Client or team name" name="recipient_name" maxLength={200} />
          <Field label="Date" name="handover_date" type="date" defaultValue={today} />
          <TextAreaField label="Note" name="note" rows={2} />
        </div>
      ),
    });
  }
  if (isOwner && i.status === "active") {
    menu.push({
      key: "complete", label: "Complete", ...status("completed", "Complete this initiative", "Adopting the technology needs an acceptance decision first. A completed initiative is read-only.", "Complete",
        <>
          <SelectField label="Outcome" name="outcome" options={OUTCOMES} placeholder="Choose" required />
          <Field label="Completed on" name="completion_date" type="date" defaultValue={today} />
          <TextAreaField label="Outcome notes" name="outcome_notes" rows={2} />
        </>),
    });
  }
  if ((isOwner || isApprover) && open) menu.push({ key: "cancel", label: "Cancel initiative", ...status("cancelled", `Cancel ${i.initiative_number}?`, "It becomes read-only and leaves every list of active work. It can be reopened.", "Cancel initiative", reason(), "destructive") });
  if ((isOwner || isApprover) && !open) menu.push({ key: "reopen", label: "Reopen", ...status("active", `Reopen ${i.initiative_number}`, "It becomes active again. Any acceptance decision is set aside and must be recorded again.", "Reopen", reason()) });

  const canLog = open && options && (isTeam || (isProcurement && i.initiative_vendors.some((v) => v.status === "active")));
  const headerActions = (
    <div className="flex flex-wrap items-center gap-2">
      {canLog && (
        <FormPanel trigger="Log progress" icon={<LogIcon />} variant="default" kind="dialog" title="Log progress" submitLabel="Log" action={createLog.bind(null, id)}
          description="Shows on the Logs page and in the weekly summary.">
          <LogFields milestones={options.milestones} tasks={[]} canTeam={isTeam} />
        </FormPanel>
      )}
      {isOwner && open && options && (
        <FormPanel trigger="Edit details" kind="sheet" title="Edit details" submitLabel="Save" action={updateInitiative.bind(null, id)}>
          <InitiativeDetailsFields value={i} people={options.people} categories={options.categories} departments={options.departments} />
        </FormPanel>
      )}
      <ActionsMenu items={menu} />
    </div>
  );

  return (
    <>
      <InitiativeHeader
        data={data}
        current="summary"
        attention={attention}
        actions={headerActions}
        next={
          <div className="grid gap-1">
            {next && <p className="text-sm"><span className="font-semibold">Next:</span> {next}</p>}
            {i.status === "paused" && (
              <p className="text-sm text-tone-warning-fg">Paused{lastStatus ? ` since ${formatDate(lastStatus.occurred_at.slice(0, 10))}` : ""}{lastStatus?.reason ? ` · ${lastStatus.reason}` : ""}</p>
            )}
            {i.status === "cancelled" && lastStatus?.reason && <p className="text-sm text-muted-foreground">Cancelled: {lastStatus.reason}</p>}
            {typeof sp.note === "string" && <p role="status" className="text-sm text-tone-warning-fg">{sp.note}</p>}
          </div>
        }
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 content-start gap-10">
          {(decision || handovers?.length) ? (
            <Section title="Decision and handover">
              <div className="grid gap-3 text-sm">
                {decision && (
                  <div className="flex flex-wrap items-start gap-3">
                    <DecisionStamp decision={decision.decision as "accepted" | "accepted_with_conditions" | "rejected"} date={formatStampDate(decision.decided_at)} />
                    <div className="min-w-0">
                      <p>{labelOf(ACCEPTANCE_DECISIONS, decision.decision).replace("Accept", "Accepted").replace("Reject", "Rejected")} by {decision.decider?.full_name ?? "management"}</p>
                      {decision.conditions && <p className="whitespace-pre-line text-muted-foreground">Conditions: {decision.conditions}</p>}
                      {decision.reason && <p className="text-muted-foreground">{decision.reason}</p>}
                    </div>
                  </div>
                )}
                {(handovers ?? []).map((h) => (
                  <p key={h.id}>
                    Handed over {formatDate(h.handover_date)} to {h.projects ? `${h.projects.project_code} ${h.projects.name}` : h.departments?.name ?? h.recipient_name}
                    {h.note && <span className="text-muted-foreground"> · {h.note}</span>}
                  </p>
                ))}
              </div>
            </Section>
          ) : null}

          <Section title="Progress">
            <ProgressFigures p={progress} base={base} />
          </Section>

          <Section title={`Since last week · ${formatDate(weekAgo)} – ${formatDate(today)}`} aside={<Link href={`${base}/timeline#history`} className="hover:underline">All history</Link>}>
            <EventFeed events={feed.slice(0, 8)} emptyText={`Nothing recorded since ${formatDate(weekAgo)}.`} />
          </Section>

          <Section title="Needs attention" count={attention.length}>
            <AttentionList items={attention} today={today} emptyText="Nothing overdue, failing or blocked." />
          </Section>

          <Section title="Due in the next 14 days" count={due.length}>
            {due.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">{(milestones ?? []).length ? "Nothing due in the next 14 days." : "No milestones yet. Add them on the Timeline."}</p>
            ) : (
              <ul className="divide-y text-sm">
                {due.map((d) => (
                  <li key={`${d.kind}${d.href}${d.what}`} className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] gap-3 py-2">
                    <span className="tabular text-xs text-muted-foreground">{formatDate(d.date)}</span>
                    <span className="min-w-0"><span className="text-xs text-muted-foreground">{d.kind} · </span><Link href={d.href} className="hover:underline">{d.what}</Link></span>
                    <span className="text-xs text-muted-foreground">{d.who ?? ""} · {d.date === today ? "today" : `in ${plural(daysBetween(today, d.date), "day")}`}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          {checks && (
            <Section title="Readiness for acceptance" aside={data.acceptanceRequestedAt && `Requested ${formatDate(data.acceptanceRequestedAt.slice(0, 10))}`}>
              <ReadinessChecklist checks={checks} />
              <p className="text-xs text-muted-foreground">Today&apos;s state. The decision keeps a copy of the check as it was when it was recorded.</p>
            </Section>
          )}
        </div>

        <div className="grid min-w-0 content-start gap-10">
          <Section title="Facts">
            <Facts
              items={[
                { label: "Type", value: labelOf(DEV_TYPES, i.development_type) },
                { label: "Category", value: i.technology_categories?.name },
                { label: "Priority", value: <Status map={PRIORITY} value={i.priority} /> },
                { label: "Department", value: i.departments?.name },
                { label: "Start", value: formatDate(i.start_date) },
                { label: "Target", value: formatDate(i.target_completion_date) },
                { label: "Completed", value: formatDate(i.actual_completion_date) },
                { label: "Objective", value: i.business_objective },
                { label: "Description", value: i.description },
              ]}
            />
            {i.is_restricted && <p className="text-xs text-muted-foreground">Restricted: visible to the team, management and admin.</p>}
          </Section>

          <Section title="Team" count={ownerPeople.length + i.initiative_members.filter((m) => !ownerIds.has(m.user_id)).length}>
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-1.5 text-sm">
              {ownerPeople.map((o) => (
                <li key={`${o.role}${o.id}`}>{o.name} <span className="text-muted-foreground">· {o.role}{o.id === user.id ? " · you" : ""}</span></li>
              ))}
              {i.initiative_members.filter((m) => !ownerIds.has(m.user_id)).map((m) => (
                <li key={m.user_id} className="flex items-center justify-between gap-2">
                  <span>{m.profiles?.full_name ?? "—"} <span className="text-muted-foreground">· {m.member_role || "Member"}</span></span>
                  {isOwner && open && (
                    <form action={removeMember.bind(null, id, m.user_id)}><Button type="submit" variant="ghost" size="sm">Remove</Button></form>
                  )}
                </li>
              ))}
            </ul>
            {isOwner && open && options && (
              <ActionForm action={addMember.bind(null, id)} submitLabel="Add to team" submitVariant="outline" resetOnSuccess className="grid gap-3 border-t pt-3">
                <SelectField label="Person" name="user_id" options={options.people} placeholder="Choose" required />
                <Field label="Role on the team" name="member_role" maxLength={100} placeholder="Tester" />
              </ActionForm>
            )}
          </Section>

          <Section title="Vendors" count={i.initiative_vendors.filter((v) => v.status === "active").length}>
            {i.initiative_vendors.length === 0 && <p className="text-sm text-muted-foreground">No vendors.</p>}
            <ul className="grid gap-2 text-sm">
              {i.initiative_vendors.map((v) => (
                <li key={v.id} className="flex items-start justify-between gap-2">
                  <span className={v.status === "withdrawn" ? "text-muted-foreground line-through" : undefined}>
                    <Link href={`/vendors/${v.vendor_id}`} className="hover:underline">{v.vendors?.name}</Link>
                    <span className="block text-xs text-muted-foreground no-underline">
                      {labelOf(VENDOR_ROLES, v.vendor_role)}{v.vendor_contacts ? ` · ${v.vendor_contacts.name}` : ""}{v.status === "withdrawn" ? ` · withdrawn: ${v.withdrawn_reason}` : ""}
                    </span>
                  </span>
                  {v.status === "active" && open && (isTeam || isProcurement) && (
                    <FormPanel trigger="Withdraw" size="sm" variant="ghost" kind="dialog" title={`Withdraw ${v.vendors?.name}?`} submitLabel="Withdraw vendor" submitVariant="destructive"
                      description="It stays on the record as withdrawn, with your reason." action={withdrawVendor.bind(null, id, v.id)}>
                      <TextAreaField label="Reason" name="reason" rows={2} required />
                    </FormPanel>
                  )}
                </li>
              ))}
            </ul>
            {open && (isTeam || isProcurement) && allVendors && (
              <FormPanel trigger="Add vendor" size="sm" kind="dialog" title="Add a vendor" submitLabel="Add vendor" action={addVendor.bind(null, id)}>
                <VendorFields vendors={allVendors.map((v) => ({ value: v.id, label: v.name }))} contacts={options?.contacts ?? []} />
                <p className="text-xs text-muted-foreground">The contact list shows people of vendors already on the initiative; set the PIC after adding a new vendor.</p>
              </FormPanel>
            )}
          </Section>

          <Section title="Linked records" count={links?.length ?? 0}>
            {!links?.length && <p className="text-sm text-muted-foreground">No linked projects, requirements or purchases.</p>}
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-1.5 text-sm">
              {(links ?? []).map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-2">
                  <span className="min-w-0">{linkLabel(l)}{l.note && <span className="block text-xs text-muted-foreground">{l.note}</span>}</span>
                  {open && (isTeam || isProcurement) && (
                    <form action={removeRecordLink.bind(null, id, l.id)}><Button type="submit" variant="ghost" size="sm">Unlink</Button></form>
                  )}
                </li>
              ))}
            </ul>
            {open && linkTargets.length > 0 && (
              <FormPanel trigger="Link a record" size="sm" kind="dialog" title="Link a record" submitLabel="Link" action={addRecordLink.bind(null, id)}
                description={isTeam ? "The team links projects, requirements and assets; Procurement links RFQs, quotations, PRs and POs." : "Link the procurement records for this initiative."}>
                <SelectField label="Record" name="target" options={linkTargets} placeholder="Choose" required />
                <Field label="Note" name="note" maxLength={500} />
              </FormPanel>
            )}
          </Section>

          {(loans?.length || (open && isTeam)) ? (
            <Section title="Loaned equipment" count={loans?.length ?? 0}>
              <ul className="grid gap-2 text-sm">
                {(loans ?? []).map((l) => (
                  <li key={l.id} className="flex items-start justify-between gap-2">
                    <span>
                      {l.description}{Number(l.quantity) !== 1 ? ` × ${l.quantity}` : ""}
                      <span className="block text-xs text-muted-foreground">
                        {[l.vendors?.name, l.serial_number, l.returned_on ? `returned ${formatDate(l.returned_on)}` : l.return_due && `due back ${formatDate(l.return_due)}`].filter(Boolean).join(" · ")}
                        {!l.returned_on && l.return_due && l.return_due < today && <span className="text-tone-danger-fg"> · overdue</span>}
                      </span>
                    </span>
                    {!l.returned_on && open && isTeam && (
                      <FormPanel trigger="Returned" size="sm" variant="ghost" kind="dialog" title={`Return ${l.description}`} submitLabel="Mark returned" action={returnLoan.bind(null, id, l.id)}>
                        <Field label="Returned on" name="returned_on" type="date" defaultValue={today} required />
                        <TextAreaField label="Condition" name="condition_note" rows={2} />
                      </FormPanel>
                    )}
                  </li>
                ))}
              </ul>
              {open && isTeam && options && (
                <FormPanel trigger="Add loaned item" size="sm" kind="sheet" title="Record loaned equipment" submitLabel="Record item" action={addLoan.bind(null, id)}>
                  <LoanFields vendors={options.vendors} />
                </FormPanel>
              )}
            </Section>
          ) : null}

          <Section title="Milestones" aside={<Link href={`${base}/timeline`} className="hover:underline">Timeline</Link>}>
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-1 text-sm">
              {(milestones ?? []).slice(0, 8).map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate">{msName.get(m.id)}</span>
                  <Status map={MILESTONE_STATUS} value={m.status} />
                </li>
              ))}
              {!milestones?.length && <li className="text-muted-foreground">No milestones yet.</li>}
            </ul>
          </Section>

          {(sessions ?? []).length > 0 && (
            <Section title="Sessions" aside={<Link href={`${base}/sessions`} className="hover:underline">All sessions</Link>}>
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-1 text-sm">
                {(sessions ?? []).sort((a, b) => b.activities.occurred_at.localeCompare(a.activities.occurred_at)).slice(0, 5).map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2">
                    <Link href={`${base}/sessions/${s.id}`} className="min-w-0 truncate hover:underline"><Code>{s.session_number}</Code> {s.activities.title}</Link>
                    <Status map={SESSION_STATUS} value={s.status} />
                  </li>
                ))}
              </ul>
            </Section>
          )}
          <p className="text-xs text-muted-foreground">Owner: {mainOwner(i)?.full_name ?? "—"}</p>
        </div>
      </div>
    </>
  );
}

type LinkRow = {
  projects: { id: string; project_code: string; name: string } | null;
  requirements: { id: string; requirement_code: string | null; title: string } | null;
  rfqs: { id: string; rfq_number: string | null } | null;
  quotations: { id: string; vendor_quotation_number: string | null } | null;
  purchase_requests: { id: string; pr_number: string | null } | null;
  purchase_orders: { id: string; po_number: string | null; status: string } | null;
  assets: { id: string; serial_number: string | null } | null;
};

function linkLabel(l: LinkRow) {
  const a = (href: string, code: string, rest?: string) => (
    <Link href={href} className="hover:underline"><Code>{code}</Code>{rest && ` ${rest}`}</Link>
  );
  if (l.projects) return a(`/projects/${l.projects.id}`, l.projects.project_code, l.projects.name);
  if (l.requirements) return a(`/requirements/${l.requirements.id}`, l.requirements.requirement_code ?? "Requirement", l.requirements.title);
  if (l.rfqs) return <>RFQ <Code>{l.rfqs.rfq_number}</Code></>;
  if (l.quotations) return a(`/quotations/${l.quotations.id}`, l.quotations.vendor_quotation_number ?? "Quotation");
  if (l.purchase_requests) return a(`/purchase-requests/${l.purchase_requests.id}`, l.purchase_requests.pr_number ?? "PR");
  if (l.purchase_orders) return a(`/purchase-orders/${l.purchase_orders.id}`, l.purchase_orders.po_number ?? "PO", `· ${l.purchase_orders.status.replaceAll("_", " ")}`);
  if (l.assets) return a(`/assets/${l.assets.id}`, l.assets.serial_number ?? "Asset");
  return <span className="text-muted-foreground">A record you cannot open</span>;
}

/** What the viewer may link: the team links projects, requirements and assets; Procurement its own records. */
async function linkOptions(supabase: Awaited<ReturnType<typeof createClient>>, procurement: boolean) {
  const [{ data: projects }, { data: requirements }, { data: assets }, pr, po] = await Promise.all([
    supabase.from("projects").select("id, project_code, name").order("project_code"),
    supabase.from("requirements").select("id, requirement_code, title").not("status", "in", "(cancelled,rejected)").order("requirement_code", { ascending: false }).limit(200),
    supabase.from("assets").select("id, serial_number, products(name)").not("serial_number", "is", null).order("serial_number").limit(200),
    procurement ? supabase.from("purchase_requests").select("id, pr_number").order("pr_number", { ascending: false }).limit(200) : Promise.resolve({ data: null }),
    procurement ? supabase.from("purchase_orders").select("id, po_number").order("po_number", { ascending: false }).limit(200) : Promise.resolve({ data: null }),
  ]);
  return [
    ...(projects ?? []).map((p) => ({ value: `project_id:${p.id}`, label: `Project ${p.project_code} · ${p.name}` })),
    ...(requirements ?? []).map((r) => ({ value: `requirement_id:${r.id}`, label: `Requirement ${r.requirement_code ?? "(draft)"} · ${r.title}` })),
    ...(assets ?? []).map((a) => ({ value: `asset_id:${a.id}`, label: `Asset ${a.serial_number}${a.products ? ` · ${a.products.name}` : ""}` })),
    ...(pr.data ?? []).map((p) => ({ value: `purchase_request_id:${p.id}`, label: `PR ${p.pr_number}` })),
    ...(po.data ?? []).map((p) => ({ value: `purchase_order_id:${p.id}`, label: `PO ${p.po_number}` })),
  ];
}
