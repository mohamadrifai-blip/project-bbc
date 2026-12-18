import Link from "next/link";
import { SelectField, TextAreaField } from "@/components/form-fields";
import { FormPanel } from "@/components/form-panel";
import { ACTION_ICONS } from "@/components/icons";
import { statusChips } from "@/components/list-toolbar";
import { Section } from "@/components/section";
import { Status } from "@/components/status";
import { EmptyState } from "@/components/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { dev, getInitiative, loadAttention } from "@/lib/development-data";
import { formatDate, todayJakarta } from "@/lib/format";
import { ACTION_STATUS, PRIORITY, toOptions } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { createTask, setTaskStatus } from "../../../actions";
import { formOptions, TaskFields } from "../../../fields";
import { InitiativeHeader } from "../initiative-header";

export const metadata = { title: "Tasks" };

const VIEWS: Record<string, { label: string }> = {
  mine: { label: "Mine" },
  open: { label: "Open" },
  blocked: { label: "Blocked" },
  overdue: { label: "Overdue" },
  done: { label: "Done" },
};
const OPEN = ["open", "in_progress", "blocked", "under_review"];

export default async function TasksPage({ params, searchParams }: PageProps<"/development/initiatives/[id]/tasks">) {
  const { id } = await params;
  const sp = await searchParams;
  const view = typeof sp.view === "string" ? sp.view : "";
  const data = await getInitiative(id);
  const { user, isTeam, isOwner, open } = data;
  const supabase = await createClient();
  const today = todayJakarta();
  const base = dev(id);

  const [attention, { data: tasks }, options] = await Promise.all([
    loadAttention(supabase, [id]),
    supabase
      .from("action_items")
      .select("id, title, status, status_note, priority, start_date, due_date, milestone_id, responsible_party, assigned_to, created_by, " +
        "assignee:profiles!action_items_assigned_to_fkey(full_name), vendor_contacts(name, vendors(name))")
      .eq("initiative_id", id)
      .order("due_date", { ascending: true, nullsFirst: false })
      .returns<TaskRow[]>(),
    formOptions(supabase, id),
  ]);
  const all = tasks ?? [];
  const overdue = (t: TaskRow) => !!t.due_date && t.due_date < today && OPEN.includes(t.status);
  const inView = (t: TaskRow, v: string) =>
    v === "mine" ? t.assigned_to === user.id
    : v === "open" ? OPEN.includes(t.status)
    : v === "blocked" ? t.status === "blocked"
    : v === "overdue" ? overdue(t)
    : v === "done" ? t.status === "done"
    : true;
  const shown = all.filter((t) => inView(t, view));
  // statusChips counts by value; give it each task's view memberships so counts match the views.
  const chips = statusChips({ path: `${base}/tasks`, statuses: all.flatMap((t) => Object.keys(VIEWS).filter((v) => inView(t, v))), map: VIEWS, active: view, name: "view" })
    .map((c, n) => (n === 0 ? { ...c, count: all.length } : c));
  const groups = [
    ...options.milestones.map((m) => ({ key: m.value, label: m.label, rows: shown.filter((t) => t.milestone_id === m.value), all: all.filter((t) => t.milestone_id === m.value) })),
    { key: "none", label: "No milestone", rows: shown.filter((t) => !t.milestone_id), all: all.filter((t) => !t.milestone_id) },
  ].filter((g) => g.rows.length);

  return (
    <>
      <InitiativeHeader data={data} current="tasks" attention={attention}
        actions={isTeam && open && (
          <FormPanel trigger="Add task" icon={<ACTION_ICONS.create />} variant="default" kind="sheet" title="Add a task" submitLabel="Add task" action={createTask.bind(null, id)}
            description="The assignee is notified and sees it under Action items and on Needs you.">
            <TaskFields people={options.people} milestones={options.milestones} contacts={options.contacts} />
          </FormPanel>
        )}
      />
      <nav aria-label="Views" className="mb-4 flex flex-wrap gap-1.5">
        {chips.map((c) => (
          <Link key={c.label} href={c.href} aria-current={c.active ? "page" : undefined}
            className={cn("pressable inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm", c.active ? "border-foreground bg-foreground text-background" : "bg-background hover:bg-accent")}>
            {c.label}<span className={cn("tabular text-xs", c.active ? "text-background/80" : "text-muted-foreground")}>{c.count}</span>
          </Link>
        ))}
      </nav>
      {!groups.length && (
        <EmptyState action={view ? <Link href={`${base}/tasks`} className="font-medium text-primary hover:underline">Show all</Link> : undefined}>
          {view ? "No tasks in this view." : isTeam ? "No tasks yet. Add the first one." : "No tasks yet. Only the initiative team can add them."}
        </EmptyState>
      )}
      <div className="grid gap-8">
        {groups.map((g) => (
          <Section key={g.key} title={g.label} aside={`${g.all.filter((t) => t.status === "done").length} of ${g.all.filter((t) => t.status !== "cancelled").length} done`}>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Task</TableHead>
                    <TableHead>Assigned to</TableHead>
                    <TableHead>Responsible</TableHead>
                    <TableHead>Start</TableHead>
                    <TableHead>Due</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead><span className="sr-only">Change status</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {g.rows.map((t) => {
                    const canChange = open && (t.assigned_to === user.id || t.created_by === user.id || isOwner);
                    return (
                      <TableRow key={t.id}>
                        <TableCell className="max-w-96 whitespace-normal">
                          <Link href={`/action-items/${t.id}`} className="font-medium text-primary hover:underline">{t.title}</Link>
                          {t.priority !== "normal" && <span className="ml-2"><Status map={PRIORITY} value={t.priority} /></span>}
                          {t.status_note && (t.status === "blocked" || t.status === "cancelled") && (
                            <span className={cn("block text-xs", t.status === "blocked" ? "text-tone-danger-fg" : "text-muted-foreground")}>{t.status_note}</span>
                          )}
                        </TableCell>
                        <TableCell>{t.assignee?.full_name ?? "—"}</TableCell>
                        <TableCell>
                          {t.responsible_party === "vendor" ? (
                            <>Vendor<span className="block text-xs text-muted-foreground">{t.vendor_contacts ? `${t.vendor_contacts.name} · ${t.vendor_contacts.vendors?.name ?? ""}` : ""}</span></>
                          ) : "Internal"}
                        </TableCell>
                        <TableCell className="tabular">{formatDate(t.start_date) || "—"}</TableCell>
                        <TableCell className={cn("tabular", overdue(t) && "text-tone-danger-fg")}>{formatDate(t.due_date) || "—"}{overdue(t) && " · overdue"}</TableCell>
                        <TableCell><Status map={ACTION_STATUS} value={t.status} /></TableCell>
                        <TableCell className="text-right">
                          {canChange && (
                            <FormPanel trigger="Status" size="sm" variant="ghost" kind="dialog" title={`Status of “${t.title}”`} submitLabel="Update status"
                              action={setTaskStatus.bind(null, id, t.id)} description="Blocked and cancelled need a note; it shows under the task.">
                              <SelectField label="Status" name="status" options={toOptions(ACTION_STATUS)} defaultValue={t.status} />
                              <TextAreaField label="Note" name="note" rows={2} defaultValue={t.status_note ?? ""} />
                            </FormPanel>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </Section>
        ))}
      </div>
      {!isTeam && <p className="mt-6 text-xs text-muted-foreground">Tasks are added by the initiative team.</p>}
    </>
  );
}

type TaskRow = {
  id: string;
  title: string;
  status: string;
  status_note: string | null;
  priority: string;
  start_date: string | null;
  due_date: string | null;
  milestone_id: string | null;
  responsible_party: string;
  assigned_to: string;
  created_by: string | null;
  assignee: { full_name: string } | null;
  vendor_contacts: { name: string; vendors: { name: string } | null } | null;
};
