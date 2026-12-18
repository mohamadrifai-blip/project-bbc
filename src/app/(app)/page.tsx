import Link from "next/link";
import type { ReactNode } from "react";
import { ACTION_ITEM_SELECT, ActionItemsTable } from "@/components/action-items";
import { Code } from "@/components/code";
import { NextStep } from "@/components/next-step";
import { PageHeader } from "@/components/page-header";
import { REQUIREMENT_ROW_SELECT, RequirementsTable } from "@/components/requirements-table";
import { MODULE_ICONS } from "@/components/icons";
import { Section } from "@/components/section";
import { StageLine } from "@/components/stage-line";
import { Status } from "@/components/status";
import { requireUser } from "@/lib/auth/current-user";
import { COMMERCIAL_READ_ROLES, hasAnyRole, LICENSE_ROLES, type Role } from "@/lib/auth/permissions";
import { addDays, formatAge, formatDate, formatDateTime, formatMoney, formatQuantity, todayJakarta } from "@/lib/format";
import { isMine, stageOfPurchaseRequest } from "@/lib/stage";
import { DEPARTMENTS, EXPIRY_STATE, labelOf, NDA_STATUS, RECEIPT_STATUS, SHIPMENT_STATUS } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Needs you" };

/** What each role does here, shown once at the foot of the page. */
const ROLE_NOTES: Record<Role, { title: string; body: string }> = {
  admin: { title: "Administration", body: "Invite users, assign roles and keep the company and master lists up to date." },
  procurement: { title: "Procurement work", body: "Record quotations, request technical reviews, raise purchase requests, and record invoices and payments on each PO." },
  rnd: { title: "Technical reviews", body: "You see quoted lines and technical documents, never prices." },
  developer: { title: "Technical reviews", body: "You see quoted lines and technical documents, never prices." },
  project: { title: "Projects", body: "Your projects, their requirements and purchase orders are under Projects. Each PO shows what has shipped and been received. When Procurement asks, review quoted lines technically (never prices)." },
  shipping: { title: "Shipments", body: "Create shipments, add PO lines, send the draft AWB sheet and record the forwarder's AWB number." },
  warehouse: { title: "Warehouse", body: "Record arrivals, complete inspections, and issue stock to projects." },
  legal: { title: "NDAs", body: "Keep the NDA register: incoming and outgoing NDAs, their status, signed copies and expiry dates." },
  approver: { title: "Management overview", body: "Sign the paper PO; Procurement records it. Spend, obligations and supply are on the Management overview; all reports are under Reports." },
};

type Group = { name: string; title: string; href?: string; count: number; body: ReactNode };

/** Each group shows the icon of the module its work lives in, as in the sidebar. */
const GROUP_MODULE: Record<string, string> = {
  "technical reviews": "#technical-reviews",
  "requirements to accept": "/requirements",
  "purchase requests": "/purchase-requests",
  payments: "/payments",
  "action items": "/action-items",
  "incoming shipments": "/shipments",
  inspections: "/receiving",
  "PO lines to receive": "/receiving",
  "low stock": "/inventory",
  "expiring licenses": "/licenses",
  "NDAs in progress": "/ndas",
  "expiring NDAs": "/ndas",
};

export default async function NeedsYouPage() {
  const user = await requireUser();
  const supabase = await createClient();
  const isProcurement = user.roles.includes("procurement");
  const isWarehouse = user.roles.includes("warehouse");
  const departments = user.roles.filter((r) => r === "rnd" || r === "developer" || r === "project");
  const today = todayJakarta();
  const none = Promise.resolve({ data: null });

  let licenseQuery = supabase
    .from("licenses")
    .select("id, license_reference, expiry_date, products(name)")
    .neq("status", "cancelled")
    .lte("expiry_date", addDays(today, 90))
    .order("expiry_date")
    .limit(30);
  if (!isProcurement) licenseQuery = licenseQuery.eq("owner_id", user.id);

  const [
    { data: roles },
    { data: awaiting },
    { data: mine },
    { data: reviews },
    { data: actions },
    { data: openPrs },
    { data: dueInvoices },
    { data: shipments },
    { data: toInspect },
    { data: toReceive },
    { data: lowStock },
    { data: licenses },
    { data: ndas },
  ] = await Promise.all([
    supabase.from("roles").select("code, name").order("sort_order"),
    isProcurement ? supabase.from("requirements").select(REQUIREMENT_ROW_SELECT).eq("status", "submitted").order("submitted_at") : none,
    user.roles.length
      ? supabase
          .from("requirements")
          .select(REQUIREMENT_ROW_SELECT)
          .eq("requested_by", user.id)
          .in("status", ["draft", "submitted", "in_progress"])
          .order("created_at", { ascending: false })
          .limit(10)
      : none,
    departments.length
      ? supabase
          .from("technical_reviews")
          .select("id, department, created_at, requirements(id, requirement_code, title)")
          .eq("status", "pending")
          .in("department", departments)
          .order("created_at")
      : none,
    user.roles.length
      ? supabase.from("action_items").select(ACTION_ITEM_SELECT).eq("assigned_to", user.id).in("status", ["open", "in_progress"]).order("due_date").limit(10)
      : none,
    // Procurement follows drafts, submissions and rejections; the approver sees what awaits a signature.
    hasAnyRole(user.roles, COMMERCIAL_READ_ROLES)
      ? supabase
          .from("purchase_requests")
          .select("id, pr_number, status, revision, submitted_at, created_at, vendors(name), requirements(requirement_code, title)")
          .in("status", isProcurement ? ["draft", "submitted", "rejected"] : ["submitted"])
          .order("created_at")
          .limit(20)
      : none,
    // IMPROVED_IA §4.1: invoices due in 14 days, and overdue (outstanding is checked below).
    isProcurement
      ? supabase
          .from("invoices")
          .select("id, vendor_invoice_number, due_date, currency_code, vendors(name)")
          .eq("status", "recorded")
          .lte("due_date", addDays(today, 14))
          .order("due_date")
          .limit(50)
      : none,
    hasAnyRole(user.roles, ["shipping", "warehouse"])
      ? supabase
          .from("shipments")
          .select("id, shipment_number, tracking_number, eta, status, forwarder:vendors(name), courier_or_forwarder")
          .in("status", ["planned", "in_transit"])
          .lte("eta", addDays(today, 14))
          .order("eta")
          .limit(30)
      : none,
    isWarehouse
      ? supabase.from("goods_receipts").select("id, receipt_number, received_at, status").eq("status", "pending_inspection").order("received_at")
      : none,
    isWarehouse
      ? supabase
          .from("po_line_progress")
          .select("purchase_order_id, purchase_order_item_id, po_number, vendor_name, line_no, description, unit_code, quantity_receivable, tracking_type")
          .eq("po_status", "issued")
          .gt("quantity_receivable", 0)
          .in("tracking_type", ["bulk", "serial"])
          .order("po_number")
          .limit(30)
      : none,
    isWarehouse || isProcurement
      ? supabase
          .from("stock_on_hand")
          .select("product_id, product_name, location_code, on_hand, minimum_stock, unit_code")
          .eq("low_stock", true)
          .order("product_name")
          .limit(30)
      : none,
    hasAnyRole(user.roles, LICENSE_ROLES) ? licenseQuery : none,
    user.roles.includes("legal")
      ? supabase
          .from("ndas")
          .select("id, nda_number, counterparty_name, status, expiry_date, created_at")
          .or(`status.in.(draft,in_review,awaiting_signature),and(status.eq.signed,expiry_date.lte.${addDays(today, 90)})`)
          .order("created_at")
          .limit(60)
      : none,
  ]);

  const [{ data: dueBalances }, { data: licenseStates }] = await Promise.all([
    dueInvoices?.length
      ? supabase.from("invoice_balances").select("invoice_id, outstanding_amount").in("invoice_id", dueInvoices.map((i) => i.id))
      : Promise.resolve({ data: [] as { invoice_id: string | null; outstanding_amount: number | null }[] }),
    licenses?.length
      ? supabase.from("license_overview").select("license_id, expiry_state").in("license_id", licenses.map((l) => l.id))
      : Promise.resolve({ data: [] as { license_id: string | null; expiry_state: string | null }[] }),
  ]);
  const owed = new Map((dueBalances ?? []).filter((b) => Number(b.outstanding_amount) > 0).map((b) => [b.invoice_id, b.outstanding_amount]));
  const paymentsDue = (dueInvoices ?? []).filter((i) => owed.has(i.id));
  const expiryOf = new Map((licenseStates ?? []).map((s) => [s.license_id, s.expiry_state]));
  const roleName = new Map((roles ?? []).map((r) => [r.code, r.name]));

  // Each group the viewer's roles give them; empty ones fold into one sentence below.
  const groups: Group[] = [];
  if (reviews)
    groups.push({
      name: "technical reviews",
      title: "Technical reviews waiting for you",
      count: reviews.length,
      body: (
        <Rows>
          {reviews.map((r) => (
            <Row
              key={r.id}
              main={
                <Link href={`/requirements/${r.requirements?.id}`} className="text-primary hover:underline">
                  <Code>{r.requirements?.requirement_code}</Code> {r.requirements?.title}
                </Link>
              }
              side={`${labelOf(DEPARTMENTS, r.department)} · waiting ${formatAge(r.created_at)}`}
            />
          ))}
        </Rows>
      ),
    });
  if (awaiting)
    groups.push({
      name: "requirements to accept",
      title: "Requirements awaiting acceptance",
      count: awaiting.length,
      body: <RequirementsTable rows={awaiting} />,
    });
  if (openPrs)
    groups.push({
      name: "purchase requests",
      title: isProcurement ? "Open purchase requests" : "Purchase requests awaiting a signed PO",
      href: "/purchase-requests",
      count: openPrs.length,
      body: (
        <Rows>
          {openPrs.map((p) => {
            const progress = stageOfPurchaseRequest({ status: p.status, po: null });
            const since = p.status === "draft" ? p.created_at : p.submitted_at;
            return (
              <li key={p.id} className="grid gap-2 py-2.5 text-sm sm:grid-cols-[minmax(0,1fr)_auto_11rem] sm:items-center sm:gap-6">
                <Link href={`/purchase-requests/${p.id}`} className="min-w-0 text-primary hover:underline">
                  <Code>{p.pr_number ?? "Draft"}</Code> · {p.vendors?.name}{" "}
                  <span className="text-muted-foreground">
                    for {p.requirements?.title} · {formatAge(since)}
                  </span>
                </Link>
                <StageLine stage={progress.stage} next={progress.next} />
                <NextStep step={progress.next} mine={!!progress.next && isMine(progress.next.owner, user.roles)} />
              </li>
            );
          })}
        </Rows>
      ),
    });
  if (dueInvoices)
    groups.push({
      name: "payments",
      title: "Payments due in 14 days or overdue",
      href: "/invoices?when=due14",
      count: paymentsDue.length,
      body: (
        <Rows>
          {paymentsDue.map((i) => {
            const overdue = !!i.due_date && i.due_date < today;
            return (
              <Row
                key={i.id}
                main={
                  <Link href={`/invoices/${i.id}`} className="text-primary hover:underline">
                    {i.vendor_invoice_number} · {i.vendors?.name}
                  </Link>
                }
                side={
                  <span className={overdue ? "font-medium text-tone-danger-fg" : undefined}>
                    <span className="tabular">{formatMoney(owed.get(i.id), i.currency_code)}</span> · {overdue ? "overdue since" : "due"} {formatDate(i.due_date)}
                  </span>
                }
              />
            );
          })}
        </Rows>
      ),
    });
  if (actions)
    groups.push({ name: "action items", title: "My action items", href: "/action-items", count: actions.length, body: <ActionItemsTable rows={actions} /> });
  if (shipments)
    groups.push({
      name: "incoming shipments",
      title: "Incoming shipments (ETA within 14 days)",
      href: "/shipments",
      count: shipments.length,
      body: (
        <Rows>
          {shipments.map((s) => (
            <Row
              key={s.id}
              main={
                <>
                  <Link href={`/shipments/${s.id}`} className="font-medium text-primary hover:underline">{s.shipment_number}</Link>{" "}
                  <span className="text-muted-foreground">{[s.forwarder?.name ?? s.courier_or_forwarder, s.tracking_number].filter(Boolean).join(" · ")}</span>
                </>
              }
              side={
                <span className="flex items-center gap-2">
                  <span className={`tabular ${s.eta && s.eta < today ? "text-tone-danger-fg" : ""}`}>ETA {formatDate(s.eta)}</span>
                  <Status map={SHIPMENT_STATUS} value={s.status} />
                </span>
              }
            />
          ))}
        </Rows>
      ),
    });
  if (toInspect)
    groups.push({
      name: "inspections",
      title: "Receipts awaiting inspection",
      href: "/receiving?status=pending_inspection",
      count: toInspect.length,
      body: (
        <Rows>
          {toInspect.map((g) => (
            <Row
              key={g.id}
              main={<Link href={`/receiving/${g.id}`} className="font-medium text-primary hover:underline">{g.receipt_number}</Link>}
              side={
                <span className="flex items-center gap-2">
                  <span className="tabular">{formatDateTime(g.received_at)}</span>
                  <Status map={RECEIPT_STATUS} value={g.status} />
                </span>
              }
            />
          ))}
        </Rows>
      ),
    });
  if (toReceive)
    groups.push({
      name: "PO lines to receive",
      title: "PO lines awaiting receipt",
      href: "/receiving/new",
      count: toReceive.length,
      body: (
        <Rows>
          {toReceive.map((l) => (
            <Row
              key={l.purchase_order_item_id}
              main={
                <>
                  <Link href={`/purchase-orders/${l.purchase_order_id}`} className="font-medium text-primary hover:underline">{l.po_number}</Link>{" "}
                  <span className="text-muted-foreground">{l.line_no}. {l.description} · {l.vendor_name}</span>
                </>
              }
              side={<span className="tabular">{formatQuantity(l.quantity_receivable)} {l.unit_code} to receive</span>}
            />
          ))}
        </Rows>
      ),
    });
  if (lowStock)
    groups.push({
      name: "low stock",
      title: "Low stock",
      href: "/inventory?low=low",
      count: lowStock.length,
      body: (
        <Rows>
          {lowStock.map((r) => (
            <Row
              key={`${r.product_id}-${r.location_code}`}
              main={<>{r.product_name} <span className="text-muted-foreground">at {r.location_code}</span></>}
              side={<span className="tabular">{formatQuantity(r.on_hand)} {r.unit_code} · minimum {formatQuantity(r.minimum_stock)}</span>}
            />
          ))}
        </Rows>
      ),
    });
  if (licenses)
    groups.push({
      name: "expiring licenses",
      title: isProcurement ? "Licenses expiring within 90 days" : "My licenses expiring within 90 days",
      href: "/licenses?state=expiring",
      count: licenses.length,
      body: (
        <Rows>
          {licenses.map((l) => {
            const state = expiryOf.get(l.id);
            return (
              <Row
                key={l.id}
                main={
                  <Link href={`/licenses/${l.id}`} className="text-primary hover:underline">
                    {l.products?.name}
                    {l.license_reference && <span className="text-muted-foreground"> · {l.license_reference}</span>}
                  </Link>
                }
                side={
                  <span className="flex items-center gap-2">
                    <span className="tabular">{formatDate(l.expiry_date)}</span>
                    {state && <Status map={EXPIRY_STATE} value={state} />}
                  </span>
                }
              />
            );
          })}
        </Rows>
      ),
    });

  if (ndas) {
    const open = ndas.filter((n) => n.status !== "signed");
    const expiring = ndas.filter((n) => n.status === "signed").sort((a, b) => (a.expiry_date ?? "").localeCompare(b.expiry_date ?? ""));
    groups.push({
      name: "NDAs in progress",
      title: "NDAs in progress",
      href: "/ndas?status=open",
      count: open.length,
      body: (
        <Rows>
          {open.map((n) => (
            <Row
              key={n.id}
              main={<Link href={`/ndas/${n.id}`} className="text-primary hover:underline">{n.nda_number} <span className="text-muted-foreground">· {n.counterparty_name}</span></Link>}
              side={<span className="flex items-center gap-2"><span className="text-muted-foreground">{formatAge(n.created_at)}</span><Status map={NDA_STATUS} value={n.status} /></span>}
            />
          ))}
        </Rows>
      ),
    });
    groups.push({
      name: "expiring NDAs",
      title: "Signed NDAs expiring within 90 days",
      href: "/ndas?state=expiring",
      count: expiring.length,
      body: (
        <Rows>
          {expiring.map((n) => (
            <Row
              key={n.id}
              main={<Link href={`/ndas/${n.id}`} className="text-primary hover:underline">{n.nda_number} <span className="text-muted-foreground">· {n.counterparty_name}</span></Link>}
              side={<span className="tabular">{formatDate(n.expiry_date)}</span>}
            />
          ))}
        </Rows>
      ),
    });
  }

  const waiting = groups.filter((g) => g.count > 0);
  const quiet = groups.filter((g) => g.count === 0).map((g) => g.name);
  const notes = [...new Map(user.roles.map((r) => [ROLE_NOTES[r].title, ROLE_NOTES[r]])).values()];
  const total = waiting.reduce((n, g) => n + g.count, 0);

  return (
    <>
      <PageHeader
        title="Needs you"
        meta={
          <>
            {user.fullName}
            {user.roles.length > 0 && <> · {user.roles.map((r) => roleName.get(r) ?? r).join(", ")}</>}
          </>
        }
        description={
          user.roles.length === 0
            ? undefined
            : total === 0
              ? "Nothing is waiting on you."
              : `${total} ${total === 1 ? "thing is" : "things are"} waiting on you, oldest first.`
        }
      />

      {user.roles.length === 0 ? (
        <p className="max-w-xl text-sm text-muted-foreground">
          You have no role yet. Ask an administrator to assign one. Until then you can only see this page and your notifications.
        </p>
      ) : (
        <div className="grid gap-10">
          {waiting.map((g) => (
            <Section
              key={g.title}
              title={g.title}
              icon={MODULE_ICONS[GROUP_MODULE[g.name]]}
              count={g.count}
              aside={g.href && <Link href={g.href} className="text-primary hover:underline">View all</Link>}
            >
              {g.body}
            </Section>
          ))}

          {quiet.length > 0 && (
            <p className="text-sm text-muted-foreground">
              Nothing waiting on: {quiet.join(", ")}.
            </p>
          )}

          {mine && mine.length > 0 && (
            <Section
              title="My open requirements"
              icon={MODULE_ICONS["/requirements"]}
              count={mine.length}
              aside={<Link href="/requirements?scope=mine" className="text-primary hover:underline">View all</Link>}
            >
              <RequirementsTable rows={mine} />
            </Section>
          )}

          <Section title="Your roles">
            <dl className="grid gap-x-8 gap-y-3 text-sm md:grid-cols-2">
              {notes.map((n) => (
                <div key={n.title}>
                  <dt className="font-medium">{n.title}</dt>
                  <dd className="text-muted-foreground">{n.body}</dd>
                </div>
              ))}
            </dl>
          </Section>
        </div>
      )}
    </>
  );
}

function Rows({ children }: { children: ReactNode }) {
  return <ul className="divide-y">{children}</ul>;
}

function Row({ main, side }: { main: ReactNode; side: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 text-sm">
      <span className="min-w-0">{main}</span>
      <span className="text-xs text-muted-foreground">{side}</span>
    </li>
  );
}
