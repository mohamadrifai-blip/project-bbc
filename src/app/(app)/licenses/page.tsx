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
import { CAN, hasAnyRole, LICENSE_ROLES } from "@/lib/auth/permissions";
import { formatDate } from "@/lib/format";
import { EXPIRY_STATE, LICENSE_TYPES, labelOf } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Licenses" };

const STATE_FILTER = [
  { value: "expiring", label: "Expiring ≤ 90 days" },
  { value: "expiring_30", label: "Expiring ≤ 30 days" },
  { value: "expiring_60", label: "Expiring 31–60 days" },
  { value: "expiring_90", label: "Expiring 61–90 days" },
  { value: "expired", label: "Expired" },
  { value: "perpetual", label: "Perpetual" },
  { value: "active", label: "Current (> 90 days)" },
  { value: "cancelled", label: "Cancelled" },
];

export default async function LicensesPage({ searchParams }: PageProps<"/licenses">) {
  const user = await requireRole(LICENSE_ROLES);
  const sp = await searchParams;
  const filtered = Object.entries(sp).some(([k, v]) => k !== "page" && !!v);
  const page = pageParam(sp.page);
  const q = param(sp.q);
  const state = param(sp.state);
  const mine = param(sp.mine);
  const supabase = await createClient();
  let query = supabase
    .from("licenses")
    .select("id, license_reference, license_type, quantity_seats, expiry_date, status, products(name), vendors(name), projects(id, project_code), owner:profiles!licenses_owner_id_fkey(full_name)", { count: "exact" })
    .order("expiry_date", { nullsFirst: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) query = query.or(`license_reference.ilike.${ilike(q)},client_reference.ilike.${ilike(q)}`);
  if (mine) query = query.eq("owner_id", user.id);
  const [{ data: licenses, count }, { data: overview }] = await Promise.all([query, supabase.from("license_overview").select("license_id, expiry_state, days_to_expiry")]);
  const stateOf = new Map((overview ?? []).map((o) => [o.license_id, o]));
  const rows = (licenses ?? []).filter((l) => {
    const s = stateOf.get(l.id)?.expiry_state ?? "";
    if (!state) return s !== "cancelled";
    return state === "expiring" ? s.startsWith("expiring") : s === state;
  });

  return (
    <>
      <PageHeader
        title="Licenses"
        description="Subscriptions, maintenance and perpetual licenses. Expiry is tracked in 90, 60 and 30-day windows; owners and Procurement get reminders (D-25)."
        actions={hasAnyRole(user.roles, CAN.manageLicenses) && <Link href="/licenses/new" className={buttonVariants()}><ACTION_ICONS.create />New license</Link>}
      />
      <ListToolbar
        q={q}
        placeholder="Reference"
        filters={[
          { name: "state", value: state, options: STATE_FILTER, all: "Not cancelled" },
          { name: "mine", value: mine, options: [{ value: "1", label: "I own" }], all: "Any owner" },
        ]}
      />
      <div className="rounded-lg border">
        <div className="overflow-x-auto">
<Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Expiry</TableHead>
              <TableHead>State</TableHead>
              <TableHead className="text-right">Seats</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead>Project</TableHead>
              <TableHead>Vendor</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!rows.length && <EmptyListRow colSpan={8} noun="licenses" filtered={filtered} path="/licenses" />}
            {rows.map((l) => {
              const o = stateOf.get(l.id);
              return (
                <TableRow key={l.id}>
                  <TableCell>
                    <Link href={`/licenses/${l.id}`} className="font-medium text-primary hover:underline">{l.products?.name}</Link>
                    {l.license_reference && <span className="block font-mono text-xs text-muted-foreground">{l.license_reference}</span>}
                  </TableCell>
                  <TableCell>{labelOf(LICENSE_TYPES, l.license_type)}</TableCell>
                  <TableCell className="tabular">
                    {formatDate(l.expiry_date) || "—"}
                    {o?.days_to_expiry != null && o.expiry_state !== "cancelled" && (
                      <span className="block text-xs text-muted-foreground">
                        {o.days_to_expiry < 0 ? `${-o.days_to_expiry} days ago` : `in ${o.days_to_expiry} days`}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>{o && <Status map={EXPIRY_STATE} value={o.expiry_state ?? ""} />}</TableCell>
                  <TableCell className="tabular text-right">{l.quantity_seats ?? "—"}</TableCell>
                  <TableCell>{l.owner?.full_name ?? "—"}</TableCell>
                  <TableCell>{l.projects ? <Link href={`/projects/${l.projects.id}`} className="hover:underline">{l.projects.project_code}</Link> : "Internal"}</TableCell>
                  <TableCell>{l.vendors?.name ?? "—"}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
</div>
        <Pagination page={page} total={count ?? 0} path="/licenses" searchParams={compact({ q, state, mine })} />
      </div>
    </>
  );
}
