import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { ACTION_ITEM_SELECT, ActionItemsTable } from "@/components/action-items";
import { Code } from "@/components/code";
import { REQUIREMENT_ROW_SELECT, RequirementsTable } from "@/components/requirements-table";
import { addDays, formatDate, formatDateTime, formatMoney, formatQuantity, todayJakarta } from "@/lib/format";
import { Status } from "@/components/status";
import { DEPARTMENTS, EXPIRY_STATE, labelOf, PR_STATUS, RECEIPT_STATUS, SHIPMENT_STATUS } from "@/lib/status";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/current-user";
import { COMMERCIAL_READ_ROLES, hasAnyRole, LICENSE_ROLES, type Role } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

// Placeholders until each module ships (IMPROVED_IA §3): what each role will see here.
const PANELS: Record<Role, { title: string; body: string }> = {
  admin: { title: "Administration", body: "Invite users, assign roles and keep the company and master lists up to date." },
  procurement: { title: "Procurement work", body: "Record quotations, request technical reviews, raise purchase requests, and record invoices and payments on each PO." },
  rnd: { title: "Technical reviews", body: "Reviews waiting for you are listed above. You see quoted lines and technical documents, never prices." },
  developer: { title: "Technical reviews", body: "Reviews waiting for you are listed above. You see quoted lines and technical documents, never prices." },
  project: { title: "Projects", body: "Your projects, their requirements and purchase orders are under Projects. Each PO shows what has shipped and been received." },
  shipping: { title: "Shipments", body: "Create shipments, add PO lines, send the draft AWB sheet and record the forwarder's AWB number. Incoming shipments are listed above." },
  warehouse: { title: "Warehouse", body: "Record arrivals, complete inspections, and issue stock to projects. Your queues are listed above." },
  approver: { title: "Management overview", body: "Submitted purchase requests are listed above, read-only: sign the paper PO and Procurement records it. Spend, obligations and supply are on the Management overview; all reports are under Reports." },
};

export default async function HomePage() {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: roles } = await supabase.from("roles").select("code, name").order("sort_order");
  const roleName = new Map((roles ?? []).map((r) => [r.code, r.name]));
  const panels = [...new Map(user.roles.map((r) => [PANELS[r].title, PANELS[r]])).values()];
  const isProcurement = user.roles.includes("procurement");
  const departments = user.roles.filter((r) => r === "rnd" || r === "developer");
  const today = todayJakarta();
  const [{ data: awaiting }, { data: mine }, { data: reviews }, { data: actions }, { data: openPrs }, { data: dueInvoices }] = await Promise.all([
    isProcurement
      ? supabase.from("requirements").select(REQUIREMENT_ROW_SELECT).eq("status", "submitted").order("submitted_at")
      : Promise.resolve({ data: null }),
    user.roles.length
      ? supabase
          .from("requirements")
          .select(REQUIREMENT_ROW_SELECT)
          .eq("requested_by", user.id)
          .in("status", ["draft", "submitted", "in_progress"])
          .order("created_at", { ascending: false })
          .limit(10)
      : Promise.resolve({ data: null }),
    departments.length
      ? supabase
          .from("technical_reviews")
          .select("id, department, created_at, requirements(id, requirement_code, title)")
          .eq("status", "pending")
          .in("department", departments)
          .order("created_at")
      : Promise.resolve({ data: null }),
    user.roles.length
      ? supabase.from("action_items").select(ACTION_ITEM_SELECT).eq("assigned_to", user.id).in("status", ["open", "in_progress"]).order("due_date").limit(10)
      : Promise.resolve({ data: null }),
    // Procurement follows drafts, submissions and rejections; the approver sees what awaits a signature.
    hasAnyRole(user.roles, COMMERCIAL_READ_ROLES)
      ? supabase
          .from("purchase_requests")
          .select("id, pr_number, status, revision, submitted_at, vendors(name), requirements(requirement_code)")
          .in("status", isProcurement ? ["draft", "submitted", "rejected"] : ["submitted"])
          .order("created_at")
          .limit(20)
      : Promise.resolve({ data: null }),
    // IMPROVED_IA §4.1: invoices due in 14 days, and overdue (outstanding is checked below).
    isProcurement
      ? supabase
          .from("invoices")
          .select("id, vendor_invoice_number, due_date, currency_code, vendors(name)")
          .eq("status", "recorded")
          .lte("due_date", addDays(today, 14))
          .order("due_date")
          .limit(50)
      : Promise.resolve({ data: null }),
  ]);
  const { data: dueBalances } = dueInvoices?.length
    ? await supabase.from("invoice_balances").select("invoice_id, outstanding_amount").in("invoice_id", dueInvoices.map((i) => i.id))
    : { data: [] };
  const owed = new Map((dueBalances ?? []).filter((b) => Number(b.outstanding_amount) > 0).map((b) => [b.invoice_id, b.outstanding_amount]));
  const paymentsDue = (dueInvoices ?? []).filter((i) => owed.has(i.id));

  return (
    <>
      <PageHeader title={`Welcome, ${user.fullName}`} description={user.email} />
      <div className="mb-6 flex flex-wrap gap-2" aria-label="Your roles">
        {user.roles.map((r) => (
          <Badge key={r} variant="secondary">{roleName.get(r) ?? r}</Badge>
        ))}
      </div>
      {reviews && (
        <section className="mb-8 grid gap-3">
          <h2 className="text-base font-semibold">
            Technical reviews waiting for you <span className="tabular text-muted-foreground">{reviews.length}</span>
          </h2>
          {reviews.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing waiting.</p>
          ) : (
            <ul className="divide-y rounded-lg border text-sm">
              {reviews.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <Link href={`/requirements/${r.requirements?.id}`} className="text-primary hover:underline">
                    <Code>{r.requirements?.requirement_code}</Code> {r.requirements?.title}
                  </Link>
                  <span className="text-muted-foreground">{labelOf(DEPARTMENTS, r.department)} · requested {formatDateTime(r.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {actions && actions.length > 0 && (
        <section className="mb-8 grid gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold">My action items</h2>
            <Link href="/action-items" className="text-sm text-primary hover:underline">View all</Link>
          </div>
          <ActionItemsTable rows={actions} />
        </section>
      )}
      {openPrs && (isProcurement || openPrs.length > 0) && (
        <section className="mb-8 grid gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold">
              {isProcurement ? "Open purchase requests" : "Purchase requests awaiting a signed PO"}{" "}
              <span className="tabular text-muted-foreground">{openPrs.length}</span>
            </h2>
            <Link href="/purchase-requests" className="text-sm text-primary hover:underline">View all</Link>
          </div>
          {openPrs.length === 0 ? (
            <p className="text-sm text-muted-foreground">None open. Create one from a quotation.</p>
          ) : (
            <ul className="divide-y rounded-lg border text-sm">
              {openPrs.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <Link href={`/purchase-requests/${p.id}`} className="text-primary hover:underline">
                    {p.pr_number ?? "Draft"} · {p.vendors?.name} <span className="text-muted-foreground">for <Code>{p.requirements?.requirement_code}</Code></span>
                  </Link>
                  <Status map={PR_STATUS} value={p.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {dueInvoices && (
        <section className="mb-8 grid gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold">
              Payments due in 14 days or overdue <span className="tabular text-muted-foreground">{paymentsDue.length}</span>
            </h2>
            <Link href="/invoices?when=due14" className="text-sm text-primary hover:underline">View all</Link>
          </div>
          {paymentsDue.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing due.</p>
          ) : (
            <ul className="divide-y rounded-lg border text-sm">
              {paymentsDue.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <Link href={`/invoices/${i.id}`} className="text-primary hover:underline">
                    {i.vendor_invoice_number} · {i.vendors?.name}
                  </Link>
                  <span className={i.due_date && i.due_date < today ? "font-medium text-tone-danger-fg" : "text-muted-foreground"}>
                    <span className="tabular">{formatMoney(owed.get(i.id), i.currency_code)}</span> · {i.due_date && i.due_date < today ? "overdue since" : "due"} {formatDate(i.due_date)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {awaiting && (
        <section className="mb-8 grid gap-3">
          <h2 className="text-base font-semibold">
            Requirements awaiting acceptance <span className="tabular text-muted-foreground">{awaiting.length}</span>
          </h2>
          {awaiting.length ? <RequirementsTable rows={awaiting} /> : <p className="text-sm text-muted-foreground">Nothing waiting. New submissions appear here.</p>}
        </section>
      )}
      {hasAnyRole(user.roles, ["shipping", "warehouse"]) && <IncomingShipments today={today} />}
      {user.roles.includes("warehouse") && <WarehouseQueues />}
      {isProcurement && !user.roles.includes("warehouse") && <LowStock />}
      {hasAnyRole(user.roles, LICENSE_ROLES) && <ExpiringLicenses userId={user.id} all={isProcurement} />}
      {mine && mine.length > 0 && (
        <section className="mb-8 grid gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold">My open requirements</h2>
            <Link href="/requirements?scope=mine" className="text-sm text-primary hover:underline">View all</Link>
          </div>
          <RequirementsTable rows={mine} />
        </section>
      )}
      {panels.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No role yet</CardTitle>
            <CardDescription>Ask an administrator to assign you a role. Until then you can only see this page and your notifications.</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {panels.map((p) => (
            <Card key={p.title}>
              <CardHeader>
                <CardTitle>{p.title}</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">{p.body}</CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

/** IMPROVED_IA §4.1, Shipping: open shipments arriving within 14 days, or already past their ETA. */
async function IncomingShipments({ today }: { today: string }) {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("shipments")
    .select("id, shipment_number, tracking_number, eta, status, forwarder:vendors(name), courier_or_forwarder")
    .in("status", ["planned", "in_transit"])
    .lte("eta", addDays(today, 14))
    .order("eta")
    .limit(30);
  return (
    <HomeSection title="Incoming shipments (ETA within 14 days)" href="/shipments" empty="No shipment is due in the next 14 days.">
      {rows?.map((s) => (
        <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
          <span>
            <Link href={`/shipments/${s.id}`} className="font-medium text-primary hover:underline">{s.shipment_number}</Link>{" "}
            <span className="text-muted-foreground">{[s.forwarder?.name ?? s.courier_or_forwarder, s.tracking_number].filter(Boolean).join(" · ")}</span>
          </span>
          <span className="flex items-center gap-2">
            <span className={`tabular text-xs ${s.eta && s.eta < today ? "text-tone-danger-fg" : "text-muted-foreground"}`}>ETA {formatDate(s.eta)}</span>
            <Status map={SHIPMENT_STATUS} value={s.status} />
          </span>
        </li>
      ))}
    </HomeSection>
  );
}

/** IMPROVED_IA §4.1, Warehouse: receipts to inspect, PO lines still to receive, and low stock. */
async function WarehouseQueues() {
  const supabase = await createClient();
  const [{ data: pending }, { data: lines }] = await Promise.all([
    supabase.from("goods_receipts").select("id, receipt_number, purchase_order_id, received_at, status").eq("status", "pending_inspection").order("received_at"),
    supabase
      .from("po_line_progress")
      .select("purchase_order_id, purchase_order_item_id, po_number, vendor_name, line_no, description, unit_code, quantity_receivable, tracking_type")
      .eq("po_status", "issued")
      .gt("quantity_receivable", 0)
      .in("tracking_type", ["bulk", "serial"])
      .order("po_number")
      .limit(30),
  ]);
  return (
    <div className="mb-8 grid gap-8 xl:grid-cols-2">
      <HomeSection title="Receipts awaiting inspection" href="/receiving?status=pending_inspection" empty="Nothing to inspect.">
        {pending?.map((g) => (
          <li key={g.id} className="flex items-center justify-between gap-2 px-3 py-2">
            <Link href={`/receiving/${g.id}`} className="font-medium text-primary hover:underline">{g.receipt_number}</Link>
            <span className="flex items-center gap-2">
              <span className="tabular text-xs text-muted-foreground">{formatDateTime(g.received_at)}</span>
              <Status map={RECEIPT_STATUS} value={g.status} />
            </span>
          </li>
        ))}
      </HomeSection>
      <HomeSection title="PO lines awaiting receipt" href="/receiving/new" empty="No stocked PO line is waiting.">
        {lines?.map((l) => (
          <li key={l.purchase_order_item_id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
            <span>
              <Link href={`/purchase-orders/${l.purchase_order_id}`} className="font-medium text-primary hover:underline">{l.po_number}</Link>{" "}
              <span className="text-muted-foreground">{l.line_no}. {l.description} · {l.vendor_name}</span>
            </span>
            <span className="tabular text-xs text-muted-foreground">{formatQuantity(l.quantity_receivable)} {l.unit_code} to receive</span>
          </li>
        ))}
      </HomeSection>
      <LowStock />
    </div>
  );
}

/** IMPROVED_IA §4.1, Warehouse and Procurement: products below their minimum. */
async function LowStock() {
  const supabase = await createClient();
  const { data: low } = await supabase
    .from("stock_on_hand")
    .select("product_id, product_name, location_code, on_hand, minimum_stock, unit_code")
    .eq("low_stock", true)
    .order("product_name")
    .limit(30);
  return (
    <HomeSection title="Low stock" href="/inventory?low=low" empty="Nothing is below its minimum.">
      {low?.map((r) => (
        <li key={`${r.product_id}-${r.location_code}`} className="flex items-center justify-between gap-2 px-3 py-2">
          <span>{r.product_name} <span className="text-muted-foreground">at {r.location_code}</span></span>
          <span className="tabular text-xs text-muted-foreground">{formatQuantity(r.on_hand)} {r.unit_code} · minimum {formatQuantity(r.minimum_stock)}</span>
        </li>
      ))}
    </HomeSection>
  );
}

/** IMPROVED_IA §4.1: licenses expiring within 90 days (or expired), for Procurement and for each license's owner (D-25). */
async function ExpiringLicenses({ userId, all }: { userId: string; all: boolean }) {
  const supabase = await createClient();
  let query = supabase
    .from("licenses")
    .select("id, license_reference, expiry_date, products(name)")
    .neq("status", "cancelled")
    .lte("expiry_date", addDays(todayJakarta(), 90))
    .order("expiry_date")
    .limit(30);
  if (!all) query = query.eq("owner_id", userId);
  const { data: rows } = await query;
  if (!all && !rows?.length) return null;
  const { data: states } = rows?.length
    ? await supabase.from("license_overview").select("license_id, expiry_state, days_to_expiry").in("license_id", rows.map((l) => l.id))
    : { data: [] };
  const stateOf = new Map((states ?? []).map((s) => [s.license_id, s]));
  return (
    <HomeSection title={all ? "Licenses expiring within 90 days" : "My licenses expiring within 90 days"} href="/licenses?state=expiring" empty="No license expires in the next 90 days.">
      {rows?.map((l) => {
        const s = stateOf.get(l.id);
        return (
          <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
            <Link href={`/licenses/${l.id}`} className="text-primary hover:underline">
              {l.products?.name}{l.license_reference && <span className="text-muted-foreground"> · {l.license_reference}</span>}
            </Link>
            <span className="flex items-center gap-2">
              <span className="tabular text-xs text-muted-foreground">{formatDate(l.expiry_date)}</span>
              {s?.expiry_state && <Status map={EXPIRY_STATE} value={s.expiry_state} />}
            </span>
          </li>
        );
      })}
    </HomeSection>
  );
}

function HomeSection({ title, href, empty, children }: { title: string; href: string; empty: string; children: React.ReactNode[] | undefined }) {
  return (
    <section className="mb-8 grid content-start gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-semibold">{title}</h2>
        <Link href={href} className="text-sm text-primary hover:underline">View all</Link>
      </div>
      {children?.length ? <ul className="divide-y rounded-md border text-sm">{children}</ul> : <p className="text-sm text-muted-foreground">{empty}</p>}
    </section>
  );
}
