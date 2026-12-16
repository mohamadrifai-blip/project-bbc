import { ACTION_ITEM_SELECT, ActionItemsTable, NewActionItem } from "@/components/action-items";
import { ListToolbar, ilike, param } from "@/components/list-toolbar";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/current-user";
import { ROLES } from "@/lib/auth/permissions";
import { ACTION_STATUS, toOptions } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Action items · Procurement Hub" };

const SCOPES = [
  { value: "mine", label: "Assigned to me" },
  { value: "created", label: "Created by me" },
  { value: "all", label: "Everyone's" },
];

export default async function ActionItemsPage({ searchParams }: PageProps<"/action-items">) {
  const user = await requireRole(ROLES);
  const sp = await searchParams;
  const q = param(sp.q);
  const scope = param(sp.scope) || "mine";
  // Open work by default; "all" in the status filter shows done and cancelled too.
  const status = param(sp.status);

  const supabase = await createClient();
  let query = supabase.from("action_items").select(ACTION_ITEM_SELECT).order("due_date", { ascending: true, nullsFirst: false }).limit(300);
  if (scope === "mine") query = query.eq("assigned_to", user.id);
  if (scope === "created") query = query.eq("created_by", user.id);
  if (q) query = query.ilike("title", ilike(q));
  query = status ? query.eq("status", status) : query.in("status", ["open", "in_progress"]);
  const [{ data: rows }, { data: people }] = await Promise.all([
    query,
    supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name"),
  ]);

  return (
    <>
      <PageHeader title="Action items" description="Follow-ups from activities, or added on their own. Open items are shown unless you filter by status." />
      <ListToolbar
        q={q}
        placeholder="Title"
        filters={[
          { name: "scope", value: scope, options: SCOPES.slice(1), all: SCOPES[0].label },
          { name: "status", value: status, options: toOptions(ACTION_STATUS), all: "Open and in progress" },
        ]}
      />
      <div className="grid gap-4">
        <ActionItemsTable rows={rows ?? []} />
        <NewActionItem links={{}} backTo="/action-items" people={(people ?? []).map((p) => ({ value: p.id, label: p.full_name }))} />
      </div>
    </>
  );
}
