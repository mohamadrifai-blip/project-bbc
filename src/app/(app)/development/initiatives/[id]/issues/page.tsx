import Link from "next/link";
import { Code } from "@/components/code";
import { Field, SelectField, TextAreaField } from "@/components/form-fields";
import { ActionsMenu, FormPanel, type PanelForm } from "@/components/form-panel";
import { ACTION_ICONS } from "@/components/icons";
import { Section } from "@/components/section";
import { Status } from "@/components/status";
import { EmptyRow } from "@/components/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { dev, getInitiative, loadAttention } from "@/lib/development-data";
import { formatDate, todayJakarta } from "@/lib/format";
import { ISSUE_CATEGORIES, ISSUE_NEXT, ISSUE_STATUS, labelOf, LIKELIHOOD, RISK_NEXT, SEVERITY } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { raiseIssue, riskOccurred, setIssueStatus } from "../../../actions";
import { formOptions, IssueFields } from "../../../fields";
import { InitiativeHeader } from "../initiative-header";

export const metadata = { title: "Issues and risks" };

const SEVERITY_ORDER = ["critical", "high", "medium", "low"];
const CLOSED = ["resolved", "closed", "occurred"];

export default async function IssuesPage({ params, searchParams }: PageProps<"/development/initiatives/[id]/issues">) {
  const { id } = await params;
  const sp = await searchParams;
  const showClosed = sp.closed === "1";
  const data = await getInitiative(id);
  const { isTeam, open, user } = data;
  const supabase = await createClient();
  const today = todayJakarta();
  const base = dev(id);

  const [attention, { data: issues }, options, { data: sessions }] = await Promise.all([
    loadAttention(supabase, [id]),
    supabase
      .from("dev_issues")
      .select("id, issue_number, kind, title, description, category, severity, likelihood, impact, plan, status, target_date, resolved_date, resolution_note, root_cause, responsible_party, created_at, session_id, from_risk_id, " +
        "owner:profiles!dev_issues_owner_id_fkey(full_name), vendor_contacts(name, vendors(name)), milestones(title), dev_sessions(session_number)")
      .eq("initiative_id", id)
      .returns<IssueRow[]>(),
    isTeam ? formOptions(supabase, id) : Promise.resolve(null),
    isTeam ? supabase.from("dev_sessions").select("id, session_number, activities!inner(title)").eq("initiative_id", id) : Promise.resolve({ data: null }),
  ]);
  const all = (issues ?? []).sort(
    (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity) || a.created_at.localeCompare(b.created_at),
  );
  const visible = (i: IssueRow) => showClosed || !CLOSED.includes(i.status);
  const groups = [
    { key: "issue", title: "Issues", rows: all.filter((i) => i.kind === "issue" && visible(i)), total: all.filter((i) => i.kind === "issue").length },
    { key: "risk", title: "Risks", rows: all.filter((i) => i.kind === "risk" && visible(i)), total: all.filter((i) => i.kind === "risk").length },
  ];
  const closedCount = all.filter((i) => CLOSED.includes(i.status)).length;
  const fromRisk = new Map(all.filter((i) => i.from_risk_id).map((i) => [i.from_risk_id!, i.issue_number]));

  const menu = (i: IssueRow): (PanelForm & { key: string; label: string })[] => {
    if (!isTeam || !open) return [];
    const next = (i.kind === "risk" ? RISK_NEXT : ISSUE_NEXT)[i.status] ?? [];
    const items: (PanelForm & { key: string; label: string })[] = [];
    if (next.length) {
      items.push({
        key: "status", label: "Change status", kind: "dialog", title: `${i.issue_number} ${i.title}`, submitLabel: "Change status", action: setIssueStatus.bind(null, id, i.id),
        description: "Resolving or closing needs a note on how it ended.",
        children: (
          <>
            <SelectField label="Status" name="status" options={next.map((s) => ({ value: s, label: ISSUE_STATUS[s]?.label ?? s }))} placeholder="Choose" required />
            <TextAreaField label="How it was resolved, or why it is closed" name="resolution_note" rows={2} defaultValue={i.resolution_note ?? ""} />
            {i.kind === "issue" && <TextAreaField label="Root cause" name="root_cause" rows={2} defaultValue={i.root_cause ?? ""} />}
          </>
        ),
      });
    }
    if (i.kind === "risk" && (i.status === "open" || i.status === "mitigating")) {
      items.push({
        key: "occurred", label: "It happened", kind: "dialog", title: `${i.issue_number} happened`, submitLabel: "Raise as issue", action: riskOccurred.bind(null, id, i.id),
        description: "Marks the risk as occurred and opens an issue with the same owner and severity.",
        children: <Field label="Issue title" name="title" defaultValue={i.title} maxLength={200} />,
      });
    }
    return items;
  };

  return (
    <>
      <InitiativeHeader data={data} current="issues" attention={attention}
        actions={isTeam && open && options && (
          <FormPanel trigger="Raise issue or risk" icon={<ACTION_ICONS.create />} variant="default" kind="sheet" title="Raise an issue or a risk" submitLabel="Raise"
            action={raiseIssue.bind(null, id)} description="A critical issue notifies the owners and management at once.">
            <IssueFields people={options.people} milestones={options.milestones} contacts={options.contacts} defaultOwner={user.id}
              sessions={(sessions ?? []).map((s) => ({ value: s.id, label: `${s.session_number} ${s.activities.title}` }))} />
          </FormPanel>
        )}
      />
      {closedCount > 0 && (
        <p className="mb-4 text-sm">
          <Link href={`${base}/issues${showClosed ? "" : "?closed=1"}`} className="text-primary hover:underline">{showClosed ? "Hide" : "Show"} {closedCount} resolved, closed or occurred</Link>
        </p>
      )}
      <div className="grid gap-10">
        {groups.map((g) => (
          <Section key={g.key} title={g.title} count={g.rows.length}>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>{g.key === "risk" ? "Risk" : "Issue"}</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>Owner</TableHead>
                    <TableHead>Target</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead><span className="sr-only">Actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!g.rows.length && (
                    <EmptyRow colSpan={7}>{g.total ? `No open ${g.title.toLowerCase()}.` : g.key === "risk" ? "No risks recorded." : "No issues recorded."}</EmptyRow>
                  )}
                  {g.rows.map((i) => {
                    const late = !!i.target_date && i.target_date < today && !CLOSED.includes(i.status);
                    return (
                      <TableRow key={i.id}>
                        <TableCell className="align-top"><Code>{i.issue_number}</Code></TableCell>
                        <TableCell className="max-w-96 align-top whitespace-normal">
                          <span className="font-medium">{i.title}</span>
                          <span className="block text-xs text-muted-foreground">
                            {[labelOf(ISSUE_CATEGORIES, i.category), i.milestones?.title, i.dev_sessions?.session_number, i.from_risk_id && "from a risk", fromRisk.get(i.id) && `became ${fromRisk.get(i.id)}`].filter(Boolean).join(" · ")}
                          </span>
                          {i.description && <span className="block text-sm text-muted-foreground">{i.description}</span>}
                          {i.impact && <span className="block text-xs"><span className="text-muted-foreground">Impact: </span>{i.impact}</span>}
                          {i.plan && <span className="block text-xs"><span className="text-muted-foreground">Plan: </span>{i.plan}</span>}
                          {i.resolution_note && CLOSED.includes(i.status) && <span className="block text-xs"><span className="text-muted-foreground">Outcome: </span>{i.resolution_note}</span>}
                        </TableCell>
                        <TableCell className="align-top">
                          <Status map={SEVERITY} value={i.severity} />
                          {i.likelihood && <span className="block text-xs text-muted-foreground">{labelOf(LIKELIHOOD, i.likelihood)}</span>}
                        </TableCell>
                        <TableCell className="align-top">
                          {i.owner?.full_name ?? "—"}
                          {i.responsible_party === "vendor" && i.vendor_contacts && (
                            <span className="block text-xs text-muted-foreground">{i.vendor_contacts.name} · {i.vendor_contacts.vendors?.name}</span>
                          )}
                        </TableCell>
                        <TableCell className={cn("tabular align-top whitespace-nowrap", late && "text-tone-danger-fg")}>
                          {formatDate(i.target_date) || "—"}{late && <span className="block text-xs">overdue</span>}
                          {i.resolved_date && <span className="block text-xs text-muted-foreground">resolved {formatDate(i.resolved_date)}</span>}
                        </TableCell>
                        <TableCell className="align-top"><Status map={ISSUE_STATUS} value={i.status} /></TableCell>
                        <TableCell className="text-right align-top"><ActionsMenu size="sm" label={`Actions for ${i.issue_number}`} items={menu(i)} /></TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </Section>
        ))}
      </div>
    </>
  );
}

type IssueRow = {
  id: string;
  issue_number: string;
  kind: string;
  title: string;
  description: string | null;
  category: string;
  severity: string;
  likelihood: string | null;
  impact: string | null;
  plan: string | null;
  status: string;
  target_date: string | null;
  resolved_date: string | null;
  resolution_note: string | null;
  root_cause: string | null;
  responsible_party: string;
  created_at: string;
  session_id: string | null;
  from_risk_id: string | null;
  owner: { full_name: string } | null;
  vendor_contacts: { name: string; vendors: { name: string } | null } | null;
  milestones: { title: string } | null;
  dev_sessions: { session_number: string } | null;
};
