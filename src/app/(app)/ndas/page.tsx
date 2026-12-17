import { ACTION_ICONS } from "@/components/icons";
import Link from "next/link";
import { compact, ilike, ListToolbar, param } from "@/components/list-toolbar";
import { EmptyListRow } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PAGE_SIZE, Pagination, pageParam } from "@/components/pagination";
import { Status } from "@/components/status";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { CAN, hasAnyRole, NDA_ROLES } from "@/lib/auth/permissions";
import { addDays, formatDate, todayJakarta } from "@/lib/format";
import { NDA_OPEN_STATUSES, ndaExpiry } from "@/lib/ndas";
import { labelOf, NDA_DIRECTIONS, NDA_EXPIRY_STATE, NDA_STATUS, NDA_TYPES, toOptions } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "NDAs" };

const STATUS_FILTER = [{ value: "open", label: "In progress" }, ...toOptions(NDA_STATUS)];
const STATE_FILTER = [
  { value: "expiring", label: "Expiring ≤ 90 days" },
  { value: "expired", label: "Expired" },
];

export default async function NdasPage({ searchParams }: PageProps<"/ndas">) {
  const user = await requireRole(NDA_ROLES);
  const sp = await searchParams;
  const filtered = Object.entries(sp).some(([k, v]) => k !== "page" && !!v);
  const page = pageParam(sp.page);
  const q = param(sp.q);
  const status = param(sp.status);
  const direction = param(sp.direction);
  const state = param(sp.state);
  const mine = param(sp.mine);
  const today = todayJakarta();
  const supabase = await createClient();
  let query = supabase
    .from("ndas")
    .select("id, nda_number, direction, nda_type, counterparty_name, purpose, status, expiry_date, companies(code), owner:profiles!ndas_owner_id_fkey(full_name)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) query = query.or(`nda_number.ilike.${ilike(q)},counterparty_name.ilike.${ilike(q)},purpose.ilike.${ilike(q)}`);
  if (status === "open") query = query.in("status", [...NDA_OPEN_STATUSES]);
  else if (status) query = query.eq("status", status);
  if (direction) query = query.eq("direction", direction);
  if (state === "expiring") query = query.eq("status", "signed").gte("expiry_date", today).lte("expiry_date", addDays(today, 90));
  if (state === "expired") query = query.eq("status", "signed").lt("expiry_date", today);
  if (mine) query = query.eq("owner_id", user.id);
  const { data: ndas, count } = await query;

  return (
    <>
      <PageHeader
        title="NDAs"
        description="Non-disclosure agreements with outside parties. Incoming: the other party's NDA, received by us. Outgoing: our NDA, sent to them. Legal and the owner get reminders 90, 60 and 30 days before a signed NDA expires."
        actions={hasAnyRole(user.roles, CAN.manageNdas) && <Link href="/ndas/new" className={buttonVariants()}><ACTION_ICONS.create />New NDA</Link>}
      />
      <ListToolbar
        q={q}
        placeholder="Number, party or purpose"
        filters={[
          { name: "status", value: status, options: STATUS_FILTER, all: "Any status" },
          { name: "direction", value: direction, options: NDA_DIRECTIONS, all: "Both directions" },
          { name: "state", value: state, options: STATE_FILTER, all: "Any expiry" },
          { name: "mine", value: mine, options: [{ value: "1", label: "I own" }], all: "Any owner" },
        ]}
      />
      <div className="rounded-lg border">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>NDA</TableHead>
                <TableHead>Other party</TableHead>
                <TableHead>Direction</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Expiry</TableHead>
                <TableHead>Owner</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!ndas?.length && <EmptyListRow colSpan={7} noun="NDAs" filtered={filtered} path="/ndas" />}
              {(ndas ?? []).map((n) => {
                const e = ndaExpiry(n, today);
                return (
                  <TableRow key={n.id}>
                    <TableCell>
                      <Link href={`/ndas/${n.id}`} className="font-mono font-medium text-primary hover:underline">{n.nda_number}</Link>
                      <span className="block text-xs text-muted-foreground">{labelOf(NDA_TYPES, n.nda_type)}</span>
                    </TableCell>
                    <TableCell className="max-w-xs">
                      {n.counterparty_name}
                      <span className="block truncate text-xs text-muted-foreground">{n.purpose}</span>
                    </TableCell>
                    <TableCell>{labelOf(NDA_DIRECTIONS, n.direction)}</TableCell>
                    <TableCell>{n.companies?.code}</TableCell>
                    <TableCell><Status map={NDA_STATUS} value={n.status} /></TableCell>
                    <TableCell className="tabular">
                      {formatDate(n.expiry_date) || "—"}
                      {e.state && e.state !== "no_expiry" && <span className="mt-1 block"><Status map={NDA_EXPIRY_STATE} value={e.state} /></span>}
                    </TableCell>
                    <TableCell>{n.owner?.full_name ?? "—"}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        <Pagination page={page} total={count ?? 0} path="/ndas" searchParams={compact({ q, status, direction, state, mine })} />
      </div>
    </>
  );
}
