import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Code } from "@/components/code";
import { Field, SelectField, TextAreaField } from "@/components/form-fields";
import { ActionsMenu, FormPanel, type PanelForm } from "@/components/form-panel";
import { Facts, Section } from "@/components/section";
import { Status } from "@/components/status";
import { EmptyRow } from "@/components/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { dev, getInitiative, loadAttention } from "@/lib/development-data";
import { formatDateTime } from "@/lib/format";
import { labelOf, SESSION_STATUS, SESSION_TYPES, toOptions, VERDICT } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { amendResult, evaluateSession, recordResult, setSessionStatus, updateSession } from "../../../../actions";
import { InitiativeHeader } from "../../initiative-header";

export async function generateMetadata({ params }: PageProps<"/development/initiatives/[id]/sessions/[sid]">): Promise<Metadata> {
  const { sid } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("dev_sessions").select("session_number").eq("id", sid).maybeSingle();
  return { title: data?.session_number ?? "Session" };
}

export default async function SessionPage({ params }: PageProps<"/development/initiatives/[id]/sessions/[sid]">) {
  const { id, sid } = await params;
  const data = await getInitiative(id);
  const { isTeam, open } = data;
  const supabase = await createClient();
  const base = dev(id);

  const [attention, { data: s }, { data: criteria }, { data: results }, { data: docs }] = await Promise.all([
    loadAttention(supabase, [id]),
    supabase
      .from("dev_sessions")
      .select("*, vendors(name), milestones(title), activities!inner(id, title, occurred_at, activity_participants(id, external_name, external_organization, profiles(full_name), vendor_contacts(name))), evaluator:profiles!dev_sessions_evaluated_by_fkey(full_name)")
      .eq("id", sid)
      .eq("initiative_id", id)
      .maybeSingle(),
    supabase.from("test_scenarios").select("id, ref, title, criterion_group, expected_result, is_mandatory, status").eq("initiative_id", id).order("created_at"),
    supabase.from("scenario_results").select("id, scenario_id, verdict, actual_result, remarks, evidence_document_id, evaluator:profiles!scenario_results_evaluator_id_fkey(full_name)").eq("session_id", sid),
    supabase.from("documents").select("id, file_name").eq("initiative_id", id).eq("status", "active").order("created_at", { ascending: false }),
  ]);
  if (!s) notFound();
  const byScenario = new Map((results ?? []).map((r) => [r.scenario_id, r]));
  // Active criteria, plus retired ones this session already judged.
  const rows = (criteria ?? []).filter((c) => c.status === "active" || byScenario.has(c.id));
  const evaluated = s.status === "evaluated";
  const editable = isTeam && open && (s.status === "planned" || s.status === "held");
  const missing = rows.filter((c) => c.is_mandatory && c.status === "active" && !byScenario.has(c.id));
  const docName = new Map((docs ?? []).map((d) => [d.id, d.file_name]));
  const docOptions = (docs ?? []).map((d) => ({ value: d.id, label: d.file_name }));
  const participants = s.activities.activity_participants.map((p) =>
    p.profiles?.full_name ?? (p.vendor_contacts ? `${p.vendor_contacts.name} (vendor)` : [p.external_name, p.external_organization].filter(Boolean).join(", ")),
  );

  const menu: (PanelForm & { key: string; label: string })[] = [];
  if (isTeam && open) {
    if (s.status === "planned") menu.push({ key: "held", label: "Mark held", kind: "dialog", title: `Mark ${s.session_number} held`, submitLabel: "Mark held", action: setSessionStatus.bind(null, id, sid, "held"), children: null, description: "Then record a verdict for each criterion and evaluate the session." });
    if (s.status === "planned" || s.status === "held") {
      menu.push({
        key: "edit", label: "Edit details", kind: "sheet", title: `Edit ${s.session_number}`, submitLabel: "Save", action: updateSession.bind(null, id, sid),
        children: (
          <div className="grid gap-4">
            <Field label="Place" name="location" defaultValue={s.location ?? ""} maxLength={300} />
            <Field label="Meeting link" name="meeting_url" defaultValue={s.meeting_url ?? ""} inputMode="url" />
            <TextAreaField label="Objectives" name="objectives" defaultValue={s.objectives ?? ""} rows={3} />
            <TextAreaField label="Features demonstrated" name="features_demonstrated" defaultValue={s.features_demonstrated ?? ""} rows={3} />
            <TextAreaField label="Technical capabilities" name="technical_capabilities" defaultValue={s.technical_capabilities ?? ""} rows={3} />
            <Field label="Product versions" name="product_versions" defaultValue={s.product_versions ?? ""} maxLength={1000} />
            <TextAreaField label="Test environment" name="environment" defaultValue={s.environment ?? ""} rows={2} />
          </div>
        ),
      });
      menu.push({ key: "cancel", label: "Cancel session", kind: "dialog", title: `Cancel ${s.session_number}?`, submitLabel: "Cancel session", submitVariant: "destructive",
        action: setSessionStatus.bind(null, id, sid, "cancelled"), children: <TextAreaField label="Reason" name="reason" rows={2} required /> });
    }
  }

  return (
    <>
      <InitiativeHeader
        data={data}
        current="sessions"
        attention={attention}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {editable && (
              <FormPanel trigger="Evaluate" variant="default" kind="dialog" title={`Evaluate ${s.session_number}`} submitLabel="Evaluate session" action={evaluateSession.bind(null, id, sid)}
                description={missing.length ? `Still missing a verdict: ${missing.map((m) => m.ref).join(", ")}. Every required criterion needs one.` : "Locks the verdicts. Later changes need a reason and show on the history."}>
                <TextAreaField label="Summary" name="summary" rows={4} required defaultValue={s.summary ?? ""} />
              </FormPanel>
            )}
            <ActionsMenu items={menu} />
          </div>
        }
      />
      <p className="mb-6 text-sm">
        <Link href={`${base}/sessions`} className="text-muted-foreground hover:underline">Sessions</Link>
        <span className="text-muted-foreground"> / </span>
        <Code>{s.session_number}</Code> <span className="font-semibold">{s.activities.title}</span> <Status map={SESSION_STATUS} value={s.status} />
      </p>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 content-start gap-10">
          <Section title="Evaluation" count={rows.length} aside={evaluated ? `Evaluated ${formatDateTime(s.evaluated_at)}${s.evaluator ? ` by ${s.evaluator.full_name}` : ""}` : undefined}>
            {evaluated && s.summary && <p className="text-sm whitespace-pre-line">{s.summary}</p>}
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Criterion</TableHead>
                    <TableHead>Expected</TableHead>
                    <TableHead>Verdict</TableHead>
                    <TableHead>What happened</TableHead>
                    <TableHead><span className="sr-only">Record</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!rows.length && (
                    <EmptyRow colSpan={5} action={<Link href={`${base}/criteria`} className="font-medium text-primary hover:underline">Add criteria</Link>}>
                      No acceptance criteria yet. Add them before evaluating.
                    </EmptyRow>
                  )}
                  {rows.map((c) => {
                    const r = byScenario.get(c.id);
                    return (
                      <TableRow key={c.id}>
                        <TableCell className="max-w-64 align-top whitespace-normal">
                          <span className="font-mono text-xs text-muted-foreground">{c.ref}</span> <span className="font-medium">{c.title}</span>
                          <span className="block text-xs text-muted-foreground">{[c.criterion_group, c.is_mandatory ? "required" : "optional", c.status === "retired" && "retired"].filter(Boolean).join(" · ")}</span>
                        </TableCell>
                        <TableCell className="max-w-64 align-top text-sm whitespace-normal text-muted-foreground">{c.expected_result}</TableCell>
                        <TableCell className="align-top">{r ? <Status map={VERDICT} value={r.verdict} /> : <span className="text-xs text-muted-foreground">{c.is_mandatory ? "Needed" : "—"}</span>}</TableCell>
                        <TableCell className="max-w-72 align-top text-sm whitespace-normal">
                          {r?.actual_result}
                          {r?.remarks && <span className="block text-xs text-muted-foreground">{r.remarks}</span>}
                          {r?.evidence_document_id && <span className="block text-xs text-muted-foreground">Evidence: {docName.get(r.evidence_document_id) ?? "a file"}</span>}
                        </TableCell>
                        <TableCell className="text-right align-top">
                          {editable && c.status === "active" && (
                            <FormPanel trigger={r ? "Change" : "Record"} size="sm" variant={r ? "ghost" : "outline"} kind="dialog" title={`${c.ref} ${c.title}`} submitLabel="Save verdict"
                              action={recordResult.bind(null, id, sid, c.id)} description={`Expected: ${c.expected_result}`}>
                              <SelectField label="Verdict" name="verdict" options={toOptions(VERDICT)} defaultValue={r?.verdict ?? ""} placeholder="Choose" required />
                              <TextAreaField label="What happened (needed for fail or partial)" name="actual_result" rows={3} defaultValue={r?.actual_result ?? ""} />
                              <TextAreaField label="Remarks" name="remarks" rows={2} defaultValue={r?.remarks ?? ""} />
                              <SelectField label="Evidence file" name="evidence_document_id" options={docOptions} defaultValue={r?.evidence_document_id ?? ""} placeholder="None" />
                            </FormPanel>
                          )}
                          {evaluated && isTeam && open && r && (
                            <FormPanel trigger="Amend" size="sm" variant="ghost" kind="dialog" title={`Amend ${c.ref} in ${s.session_number}`} submitLabel="Amend result"
                              action={amendResult.bind(null, id, r.id)} description="The session is evaluated, so the change and its reason go on the history.">
                              <SelectField label="Verdict" name="verdict" options={toOptions(VERDICT)} defaultValue={r.verdict} required />
                              <TextAreaField label="What happened" name="actual_result" rows={3} defaultValue={r.actual_result ?? ""} />
                              <TextAreaField label="Reason for amending" name="reason" rows={2} required />
                            </FormPanel>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            {editable && missing.length > 0 && rows.length > 0 && (
              <p className="text-xs text-muted-foreground">{missing.length} required {missing.length === 1 ? "criterion still needs" : "criteria still need"} a verdict before evaluating.</p>
            )}
          </Section>

          {(s.features_demonstrated || s.technical_capabilities) && (
            <Section title="What was shown">
              <Facts items={[
                { label: "Features demonstrated", value: s.features_demonstrated && <span className="whitespace-pre-line">{s.features_demonstrated}</span> },
                { label: "Technical capabilities", value: s.technical_capabilities && <span className="whitespace-pre-line">{s.technical_capabilities}</span> },
              ]} />
            </Section>
          )}
        </div>

        <div className="grid min-w-0 content-start gap-10">
          <Section title="Session">
            <Facts items={[
              { label: "Type", value: labelOf(SESSION_TYPES, s.session_type) },
              { label: "When", value: formatDateTime(s.activities.occurred_at) },
              { label: "Vendor", value: s.vendors?.name },
              { label: "Milestone", value: s.milestones?.title },
              { label: "Place", value: s.location },
              { label: "Meeting link", value: s.meeting_url && <a href={s.meeting_url} target="_blank" rel="noreferrer" className="break-all text-primary hover:underline">{s.meeting_url}</a> },
              { label: "Objectives", value: s.objectives && <span className="whitespace-pre-line">{s.objectives}</span> },
              { label: "Versions", value: s.product_versions },
              { label: "Environment", value: s.environment },
              { label: "Cancelled", value: s.status === "cancelled" ? s.cancelled_reason : null },
            ]} />
          </Section>
          <Section title="Participants" count={participants.length}>
            {participants.length ? (
              <ul className="grid gap-1 text-sm">{participants.map((p, n) => <li key={n}>{p}</li>)}</ul>
            ) : (
              <p className="text-sm text-muted-foreground">None recorded.</p>
            )}
          </Section>
        </div>
      </div>
    </>
  );
}
