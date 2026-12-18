import { ACTION_ICONS } from "@/components/icons";
import Link from "next/link";
import { Code } from "@/components/code";
import { Country } from "@/components/country";
import { compact, ilike, ListToolbar, param, statusChips } from "@/components/list-toolbar";
import { EmptyListRow } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PAGE_SIZE, Pagination, pageParam } from "@/components/pagination";
import { Status } from "@/components/status";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { CAN, hasAnyRole, ROLES } from "@/lib/auth/permissions";
import { labelOf, VENDOR_STATUS, VENDOR_TYPES } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Vendors" };

export default async function VendorsPage({ searchParams }: PageProps<"/vendors">) {
  const user = await requireRole(ROLES);
  const sp = await searchParams;
  const filtered = Object.entries(sp).some(([k, v]) => k !== "page" && !!v);
  const page = pageParam(sp.page);
  const q = param(sp.q);
  const status = param(sp.status);
  const type = param(sp.type);

  const supabase = await createClient();
  let query = supabase.from("vendors").select("id, vendor_code, name, vendor_type, country_code, status, vendor_categories(categories(name))", { count: "exact" }).order("name").range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) query = query.or(`name.ilike.${ilike(q)},vendor_code.ilike.${ilike(q)},legal_name.ilike.${ilike(q)}`);
  if (status) query = query.eq("status", status);
  if (type) query = query.eq("vendor_type", type);
  let counts = supabase.from("vendors").select("status");
  if (type) counts = counts.eq("vendor_type", type);
  const [{ data: vendors, count }, { data: all }] = await Promise.all([query, counts]);

  return (
    <>
      <PageHeader
        title="Vendors"
        description="Principals, distributors, service providers and forwarders."
        actions={hasAnyRole(user.roles, CAN.manageVendors) && <Button asChild><Link href="/vendors/new"><ACTION_ICONS.create />New vendor</Link></Button>}
      />
      <ListToolbar
        q={q}
        placeholder="Name or code"
        chips={statusChips({ path: "/vendors", statuses: (all ?? []).map((v) => v.status), map: VENDOR_STATUS, active: status, keep: compact({ type }) })}
        keep={compact({ status })}
        filters={[{ name: "type", value: type, options: VENDOR_TYPES, all: "All types" }]}
      />
      <div className="rounded-lg border">
        <div className="overflow-x-auto">
<Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Country</TableHead>
              <TableHead>Categories</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!vendors?.length && <EmptyListRow colSpan={6} noun="vendors" filtered={filtered} path="/vendors" />}
            {(vendors ?? []).map((v) => (
              <TableRow key={v.id}>
                <TableCell><Link href={`/vendors/${v.id}`} className="text-primary hover:underline"><Code>{v.vendor_code}</Code></Link></TableCell>
                <TableCell className="font-medium">{v.name}</TableCell>
                <TableCell>{labelOf(VENDOR_TYPES, v.vendor_type)}</TableCell>
                <TableCell><Country code={v.country_code} /></TableCell>
                <TableCell className="max-w-64 truncate text-muted-foreground">
                  {v.vendor_categories.map((c) => c.categories?.name).filter(Boolean).join(", ") || "—"}
                </TableCell>
                <TableCell><Status map={VENDOR_STATUS} value={v.status} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
</div>
        <Pagination page={page} total={count ?? 0} path="/vendors" searchParams={compact({ q, status, type })} />
      </div>
    </>
  );
}
