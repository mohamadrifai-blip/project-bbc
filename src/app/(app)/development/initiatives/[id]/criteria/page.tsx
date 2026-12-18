import Link from "next/link";
import { FormPanel, ActionsMenu, type PanelForm } from "@/components/form-panel";
import { TextAreaField } from "@/components/form-fields";
import { FigureRow } from "@/components/development/figure-row";
import { VerdictTrail } from "@/components/development/verdict-trail";
import { ACTION_ICONS } from "@/components/icons";
import { Section } from "@/components/section";
import { Status } from "@/components/status";
import { EmptyRow } from "@/components/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { dev, getInitiative, loadAttention } from "@/lib/development-data";
import { VERDICT } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { addCriterion, retireCriterion, updateCriterion } from "../../../actions";
import { CriterionFields } from "../../../fields";
import { InitiativeHeader } from "../initiative-header";

export const metadata = { title: "Acceptance criteria" };

/** How many past evaluated sessions each criterion shows in its trail. */
const TRAIL = 6;

export default async function CriteriaPage({ params, searchParams }: PageProps<"/development/initiatives/[id]/criteria">) {
  const { id } = await params;
  const sp = await searchParams;
  const showRetired = sp.retired === "1";
  const data = await getInitiative(id);
  const { isTeam, open, progress } = data;
  const supabase = await createClient();
  const base = dev(id);

  const [attention, { data: criteria }, { data: latest }, { data: sessions }, { data: results }] = await Promise.all([
    loadAttention(supabase, [id]),
    supabase.from("test_scenarios").select("id, ref, title, criterion_group, requirement_text, expected_result, is_mandatory, weight, status, retired_reason").eq("initiative_id", id).order("created_at"),
    supabase.from("scenario_latest").select("scenario_id, verdict, session_id").eq("initiative_id", id),
    supabase.from("dev_sessions").select("id, session_number, activities!inner(occurred_at)").eq("initiative_id", id).eq("status", "evaluated"),
    supabase.from("scenario_results").select("scenario_id, session_id, verdict, dev_sessions!inner(initiative_id, status)").eq("dev_sessions.initiative_id", id).eq("dev_sessions.status", "evaluated"),
  ]);
  const all = criteria ?? [];
  const shown = all.filter((c) => showRetired || c.status === "active");
  const latestBy = new Map((latest ?? []).map((l) => [l.scenario_id, l]));
  const trailSessions = (sessions ?? []).sort((a, b) => a.activities.occurred_at.localeCompare(b.activities.occurred_at)).slice(-TRAIL);
  const sessionName = new Map((sessions ?? []).map((s) => [s.id, s.session_number]));
  const verdictOf = new Map((results ?? []).map((r) => [`${r.scenario_id}:${r.session_id}`, r.verdict]));
  const groups = [...new Set(shown.map((c) => c.criterion_group ?? ""))].sort((a, b) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b)));
  const retired = all.filter((c) => c.status === "retired").length;

  const rowMenu = (c: (typeof all)[number]): (PanelForm & { key: string; label: string })[] =>
    isTeam && open && c.status === "active"
      ? [
          {
            key: "edit", label: "Edit", kind: "sheet", title: `Edit ${c.ref}`, submitLabel: "Save", action: updateCriterion.bind(null, id, c.id),
            description: latestBy.has(c.id) ? "This criterion has results, so it cannot change. Retire it and add a new one instead." : undefined,
            children: <CriterionFields value={{ ...c, weight: Number(c.weight) }} />,
          },
          {
            key: "retire", label: "Retire", kind: "dialog", title: `Retire ${c.ref}?`, submitLabel: "Retire criterion", submitVariant: "destructive", action: retireCriterion.bind(null, id, c.id),
            description: "It leaves the figures and new sessions. Its past results stay.",
            children: <TextAreaField label="Reason" name="reason" rows={2} required />,
          },
        ]
      : [];

  return (
    <>
      <InitiativeHeader data={data} current="criteria" attention={attention}
        actions={isTeam && open && (
          <FormPanel trigger="Add criterion" icon={<ACTION_ICONS.create />} variant="default" kind="sheet" title="Add an acceptance criterion" submitLabel="Add criterion" action={addCriterion.bind(null, id)}
            description="Every session records a verdict against each active criterion. Required ones decide readiness for acceptance.">
            <CriterionFields />
          </FormPanel>
        )}
      />
      <div className="grid gap-10">
        <FigureRow
          figures={[
            { label: "Required passed", value: `${progress?.mandatory_passed ?? 0} / ${progress?.mandatory_total ?? 0}` },
            { label: "Failing", value: progress?.mandatory_failing ?? 0, tone: "danger" },
            { label: "Partial", value: progress?.mandatory_partial ?? 0, tone: "warning" },
            { label: "Not tested", value: progress?.mandatory_not_tested ?? 0 },
            { label: "Weighted pass rate", value: progress?.weighted_pass_rate == null ? "—" : `${Math.round(Number(progress.weighted_pass_rate) * 100)}%` },
          ]}
        />
        <p className="-mt-6 text-xs text-muted-foreground">
          The latest verdict from an evaluated session counts. Weighted pass rate: passes count fully, partials half.
          {retired > 0 && (
            <> <Link href={`${base}/criteria${showRetired ? "" : "?retired=1"}`} className="text-primary hover:underline">{showRetired ? "Hide" : "Show"} {retired} retired</Link></>
          )}
        </p>

        {!shown.length && (
          <div className="rounded-lg border">
            <Table><TableBody><EmptyRow colSpan={1}>{isTeam ? "No criteria yet. Add what the technology must do to be accepted." : "No criteria yet."}</EmptyRow></TableBody></Table>
          </div>
        )}
        {groups.map((g) => {
          const rows = shown.filter((c) => (c.criterion_group ?? "") === g);
          return (
            <Section key={g || "none"} title={g || "Ungrouped"} count={rows.length}>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Criterion</TableHead>
                      <TableHead>Expected result</TableHead>
                      <TableHead>Latest</TableHead>
                      <TableHead>Sessions{trailSessions.length ? `, oldest first` : ""}</TableHead>
                      <TableHead><span className="sr-only">Actions</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((c) => {
                      const l = latestBy.get(c.id);
                      return (
                        <TableRow key={c.id} className={c.status === "retired" ? "text-muted-foreground" : undefined}>
                          <TableCell className="max-w-80 align-top whitespace-normal">
                            <span className="font-mono text-xs text-muted-foreground">{c.ref}</span> <span className="font-medium">{c.title}</span>
                            <span className="block text-xs text-muted-foreground">
                              {[c.is_mandatory ? "Required" : "Optional", Number(c.weight) !== 1 && `weight ${Number(c.weight)}`, c.status === "retired" && `retired: ${c.retired_reason}`].filter(Boolean).join(" · ")}
                            </span>
                            {c.requirement_text && <span className="block text-xs text-muted-foreground">{c.requirement_text}</span>}
                          </TableCell>
                          <TableCell className="max-w-72 align-top text-sm whitespace-normal">{c.expected_result}</TableCell>
                          <TableCell className="align-top">
                            {l?.verdict ? (
                              <span className="grid gap-0.5">
                                <Status map={VERDICT} value={l.verdict} />
                                {l.session_id && <Link href={`${base}/sessions/${l.session_id}`} className="font-mono text-xs text-muted-foreground hover:underline">{sessionName.get(l.session_id)}</Link>}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">Not tested</span>
                            )}
                          </TableCell>
                          <TableCell className="align-top">
                            <VerdictTrail results={trailSessions.filter((s) => verdictOf.has(`${c.id}:${s.id}`) || c.status === "active").map((s) => ({ verdict: verdictOf.get(`${c.id}:${s.id}`) ?? null, label: s.session_number }))} />
                          </TableCell>
                          <TableCell className="text-right align-top">
                            <ActionsMenu size="sm" label={`Actions for ${c.ref}`} items={rowMenu(c)} />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </Section>
          );
        })}
      </div>
    </>
  );
}
