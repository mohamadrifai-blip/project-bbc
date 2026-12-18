import Link from "next/link";
import { FormPanel } from "@/components/form-panel";
import { EmptyState } from "@/components/empty-state";
import { cn } from "@/lib/utils";
import { dev, getInitiative, loadAttention } from "@/lib/development-data";
import { formatDateTime } from "@/lib/format";
import { ALL_ACTIVITY_TYPES, labelOf } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { createLog } from "../../../actions";
import { formOptions, LogFields } from "../../../fields";
import { InitiativeHeader, LogIcon } from "../initiative-header";

export const metadata = { title: "Logs" };

const FILTERS = [
  { value: "", label: "All" },
  { value: "progress_update", label: "Progress" },
  { value: "technical_decision", label: "Decisions" },
  { value: "vendor_discussion", label: "Vendor" },
  { value: "meeting", label: "Meetings" },
  { value: "note", label: "Notes" },
];

export default async function LogsPage({ params, searchParams }: PageProps<"/development/initiatives/[id]/logs">) {
  const { id } = await params;
  const sp = await searchParams;
  const type = typeof sp.type === "string" ? sp.type : "";
  const data = await getInitiative(id);
  const { isTeam, isProcurement, open, initiative } = data;
  const supabase = await createClient();
  const base = dev(id);
  // Procurement may log vendor discussions while a vendor is on the initiative (02_DATA_MODEL §activities).
  const canLog = open && (isTeam || (isProcurement && initiative.initiative_vendors.some((v) => v.status === "active")));

  const [attention, { data: logs }, options, { data: tasks }] = await Promise.all([
    loadAttention(supabase, [id]),
    supabase
      .from("activities")
      .select("id, title, activity_type, occurred_at, notes, decisions, milestones(title), action_items!activities_action_item_id_fkey(id, title), creator:profiles!activities_created_by_fkey(full_name)")
      .eq("initiative_id", id)
      .neq("activity_type", "demo_session")
      .order("occurred_at", { ascending: false }),
    canLog ? formOptions(supabase, id) : Promise.resolve(null),
    canLog ? supabase.from("action_items").select("id, title").eq("initiative_id", id).not("status", "in", "(done,cancelled)").order("title") : Promise.resolve({ data: null }),
  ]);
  const shown = (logs ?? []).filter((l) => !type || l.activity_type === type);
  const months = [...new Set(shown.map((l) => l.occurred_at.slice(0, 7)))];
  const monthName = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <>
      <InitiativeHeader data={data} current="logs" attention={attention}
        actions={canLog && options && (
          <FormPanel trigger="Log progress" icon={<LogIcon />} variant="default" kind="dialog" title="Log progress" submitLabel="Log" action={createLog.bind(null, id)}
            description="Technical decisions lock 24 hours after they are logged.">
            <LogFields milestones={options.milestones} tasks={(tasks ?? []).map((t) => ({ value: t.id, label: t.title }))} canTeam={isTeam} />
          </FormPanel>
        )}
      />
      <nav aria-label="Log type" className="mb-6 flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <Link key={f.value} href={`${base}/logs${f.value ? `?type=${f.value}` : ""}`} aria-current={type === f.value ? "page" : undefined}
            className={cn("inline-flex h-8 items-center rounded-full border px-3 text-sm", type === f.value ? "border-foreground bg-foreground text-background" : "bg-background hover:bg-accent")}>
            {f.label}
          </Link>
        ))}
      </nav>
      {!shown.length && (
        <EmptyState action={type ? <Link href={`${base}/logs`} className="font-medium text-primary hover:underline">Show all</Link> : undefined}>
          {type ? "No entries of this type." : "Nothing logged yet. Log progress, vendor discussions and technical decisions as they happen."}
        </EmptyState>
      )}
      <div className="grid max-w-3xl gap-10">
        {months.map((m) => (
          <section key={m} aria-labelledby={`m-${m}`}>
            <h2 id={`m-${m}`} className="mb-3 border-b pb-2 text-sm font-semibold">{monthName(m)}</h2>
            <ol className="grid gap-6">
              {shown.filter((l) => l.occurred_at.startsWith(m)).map((l) => (
                <li key={l.id} id={`log-${l.id}`} className="scroll-mt-24 target:rounded-md target:bg-accent/60 target:p-2">
                  <p className="text-xs text-muted-foreground">
                    <span className="tabular">{formatDateTime(l.occurred_at)}</span> · {labelOf(ALL_ACTIVITY_TYPES, l.activity_type)} · {l.creator?.full_name ?? "—"}
                  </p>
                  <h3 className="font-medium">{l.title}</h3>
                  {l.notes && <p className="mt-1 text-sm whitespace-pre-line">{l.notes}</p>}
                  {l.decisions && (
                    <p className="mt-2 border-l-2 border-foreground/30 pl-3 text-sm whitespace-pre-line"><span className="font-medium">Decided: </span>{l.decisions}</p>
                  )}
                  {(l.milestones || l.action_items) && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {l.milestones && <>Milestone: {l.milestones.title}</>}
                      {l.milestones && l.action_items && " · "}
                      {l.action_items && <>Task: <Link href={`/action-items/${l.action_items.id}`} className="hover:underline">{l.action_items.title}</Link></>}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </>
  );
}
