import Link from "next/link";
import { Code } from "@/components/code";
import { FormPanel } from "@/components/form-panel";
import { ACTION_ICONS } from "@/components/icons";
import { Status } from "@/components/status";
import { EmptyRow } from "@/components/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { dev, getInitiative, loadAttention } from "@/lib/development-data";
import { formatDateTime, todayJakarta } from "@/lib/format";
import { labelOf, SESSION_STATUS, SESSION_TYPES } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { planSession } from "../../../actions";
import { formOptions, SessionFields } from "../../../fields";
import { InitiativeHeader } from "../initiative-header";

export const metadata = { title: "Sessions" };

export default async function SessionsPage({ params }: PageProps<"/development/initiatives/[id]/sessions">) {
  const { id } = await params;
  const data = await getInitiative(id);
  const { isTeam, open } = data;
  const supabase = await createClient();
  const today = todayJakarta();
  const base = dev(id);

  const [attention, { data: sessions }, { data: results }, options] = await Promise.all([
    loadAttention(supabase, [id]),
    supabase
      .from("dev_sessions")
      .select("id, session_number, session_type, status, summary, cancelled_reason, vendors(name), activities!inner(title, occurred_at)")
      .eq("initiative_id", id),
    supabase.from("scenario_results").select("session_id, verdict, dev_sessions!inner(initiative_id)").eq("dev_sessions.initiative_id", id),
    isTeam ? formOptions(supabase, id) : Promise.resolve(null),
  ]);
  const rows = (sessions ?? []).sort((a, b) => b.activities.occurred_at.localeCompare(a.activities.occurred_at));
  const tally = (sid: string) => {
    const r = (results ?? []).filter((x) => x.session_id === sid);
    const n = (v: string) => r.filter((x) => x.verdict === v).length;
    return r.length ? [n("pass") && `${n("pass")} pass`, n("partial") && `${n("partial")} partial`, n("fail") && `${n("fail")} fail`, n("not_tested") && `${n("not_tested")} not tested`].filter(Boolean).join(" · ") : "";
  };

  return (
    <>
      <InitiativeHeader data={data} current="sessions" attention={attention}
        actions={isTeam && open && options && (
          <FormPanel trigger="Plan session" icon={<ACTION_ICONS.create />} variant="default" kind="sheet" title="Plan a demo or POC session" submitLabel="Plan session"
            action={planSession.bind(null, id)} description="It also shows under Activities. After it is held, record a verdict for each criterion and evaluate it.">
            <SessionFields vendors={options.vendors} milestones={options.milestones} />
          </FormPanel>
        )}
      />
      <div className="rounded-lg border">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Session</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Vendor</TableHead>
                <TableHead>When</TableHead>
                <TableHead>Results</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!rows.length && (
                <EmptyRow colSpan={7}>{isTeam ? "No sessions yet. Plan the first demo or POC." : "No sessions yet."}</EmptyRow>
              )}
              {rows.map((s) => {
                const due = s.status === "planned" && s.activities.occurred_at.slice(0, 10) < today;
                return (
                  <TableRow key={s.id}>
                    <TableCell><Link href={`${base}/sessions/${s.id}`} className="font-medium text-primary hover:underline"><Code>{s.session_number}</Code></Link></TableCell>
                    <TableCell className="max-w-80 whitespace-normal">
                      <Link href={`${base}/sessions/${s.id}`} className="hover:underline">{s.activities.title}</Link>
                      {s.status === "cancelled" && s.cancelled_reason && <span className="block text-xs text-muted-foreground">{s.cancelled_reason}</span>}
                    </TableCell>
                    <TableCell>{labelOf(SESSION_TYPES, s.session_type)}</TableCell>
                    <TableCell>{s.vendors?.name ?? "—"}</TableCell>
                    <TableCell className="tabular whitespace-nowrap">{formatDateTime(s.activities.occurred_at)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{tally(s.id) || "—"}</TableCell>
                    <TableCell>
                      <Status map={SESSION_STATUS} value={due ? "held" : s.status} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>
    </>
  );
}
