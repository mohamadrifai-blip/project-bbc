import Link from "next/link";
import type { ReactNode } from "react";
import { NativeSelect } from "@/components/form-fields";
import { param } from "@/components/list-toolbar";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requireRole } from "@/lib/auth/current-user";
import { OVERVIEW_ROLES } from "@/lib/auth/permissions";
import { formatDateTime, formatMoney, todayJakarta } from "@/lib/format";
import { labelOf, REASON_CATEGORIES } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Management overview · Procurement Hub" };

type Money = { currency: string; amount: number; base: number | null };
type PerCurrency = Map<string, { amount: number; base: number; unconverted: number; count: number }>;

/** Sums per currency; the IDR figure only from recorded rates (D-44, Q-6). */
function byCurrency(rows: Money[]): PerCurrency {
  const m: PerCurrency = new Map();
  for (const r of rows) {
    const t = m.get(r.currency) ?? { amount: 0, base: 0, unconverted: 0, count: 0 };
    t.amount += r.amount;
    t.count += 1;
    if (r.base == null) t.unconverted += 1;
    else t.base += r.base;
    m.set(r.currency, t);
  }
  return new Map([...m.entries()].sort(([a], [b]) => a.localeCompare(b)));
}

function quarterStart(today: string) {
  const month = Math.floor((+today.slice(5, 7) - 1) / 3) * 3 + 1;
  return `${today.slice(0, 4)}-${String(month).padStart(2, "0")}-01`;
}

export default async function OverviewPage({ searchParams }: PageProps<"/overview">) {
  await requireRole(OVERVIEW_ROLES);
  const sp = await searchParams;
  const today = todayJakarta();
  const from = param(sp.from) || quarterStart(today);
  const to = param(sp.to) || today;
  const project = param(sp.project);
  const vendor = param(sp.vendor);
  const supabase = await createClient();

  const spend = (view: "spend_committed" | "spend_invoiced" | "spend_paid") => {
    let q = supabase.from(view).select("spend_date, currency_code, amount, amount_base, vendor_id, project_id").gte("spend_date", from).lte("spend_date", to).limit(20000);
    if (project) q = q.eq("project_id", project);
    if (vendor) q = q.eq("vendor_id", vendor);
    return q;
  };
  const [
    committed, invoiced, paid, { data: vendors }, { data: projects }, { data: submitted }, { data: balances }, { data: issued },
    { data: lateLines }, { count: inTransit }, { count: toInspect }, { data: low }, { data: adjustments }, { data: licenses }, { data: roleChanges },
  ] = await Promise.all([
    spend("spend_committed"), spend("spend_invoiced"), spend("spend_paid"),
    supabase.from("vendors").select("id, name").order("name"),
    supabase.from("projects").select("id, project_code, name").order("project_code"),
    supabase.from("purchase_requests").select("submitted_at").eq("status", "submitted").order("submitted_at"),
    supabase.from("invoice_balances").select("invoice_id, currency_code, outstanding_amount, is_overdue").gt("outstanding_amount", 0),
    supabase.from("purchase_orders").select("id").eq("status", "issued"),
    supabase.from("po_line_progress").select("purchase_order_id").eq("po_status", "issued").neq("received_state", "received").lt("expected_delivery_date", today),
    supabase.from("shipments").select("id", { count: "exact", head: true }).eq("status", "in_transit"),
    supabase.from("goods_receipts").select("id", { count: "exact", head: true }).eq("status", "pending_inspection"),
    supabase.from("stock_on_hand").select("product_id").eq("low_stock", true),
    supabase.from("stock_movements").select("reason_category, quantity_delta").in("movement_type", ["adjustment_in", "adjustment_out"])
      .gte("movement_date", `${from}T00:00:00+07:00`).lte("movement_date", `${to}T23:59:59+07:00`),
    supabase.from("license_overview").select("expiry_state, status"),
    supabase.from("audit_logs").select("id, occurred_at, action, after_data, before_data, record_id, actor:profiles!audit_logs_actor_user_id_fkey(full_name)")
      .eq("table_name", "user_roles").order("occurred_at", { ascending: false }).limit(5),
  ]);
  const { data: poSums } = issued?.length
    ? await supabase.from("po_financial_summary").select("currency_code, not_invoiced").in("purchase_order_id", issued.map((p) => p.id)).gt("not_invoiced", 0)
    : { data: [] };
  const vendorName = new Map((vendors ?? []).map((v) => [v.id, v.name]));
  const projectName = new Map((projects ?? []).map((p) => [p.id, p.project_code]));
  const money = (rows: { currency_code: string | null; amount: number | null; amount_base: number | null }[] | null) =>
    (rows ?? []).map((r) => ({ currency: r.currency_code ?? "", amount: Number(r.amount ?? 0), base: r.amount_base == null ? null : Number(r.amount_base) }));
  const measures = [
    { key: "committed", label: "Committed", hint: "Issued POs by PO date", rows: committed.data },
    { key: "invoiced", label: "Invoiced", hint: "Recorded invoices by invoice date", rows: invoiced.data },
    { key: "paid", label: "Paid", hint: "Posted payments by payment date", rows: paid.data },
  ];
  const filterQuery = (extra: Record<string, string>) =>
    new URLSearchParams({ from, to, ...(project && { project }), ...(vendor && { vendor }), ...extra }).toString();

  // Trend and top lists use the committed measure.
  const monthly = new Map<string, Map<string, number>>();
  for (const r of committed.data ?? []) {
    const m = r.spend_date?.slice(0, 7) ?? "";
    const per = monthly.get(m) ?? new Map<string, number>();
    per.set(r.currency_code ?? "", (per.get(r.currency_code ?? "") ?? 0) + Number(r.amount));
    monthly.set(m, per);
  }
  const months = [...monthly.keys()].sort();
  const trendCurrencies = [...new Set((committed.data ?? []).map((r) => r.currency_code ?? ""))].sort();
  const maxOf = new Map(trendCurrencies.map((c) => [c, Math.max(...months.map((m) => monthly.get(m)?.get(c) ?? 0))]));
  const top = (key: "vendor_id" | "project_id") => {
    const m = new Map<string, Map<string, number>>();
    for (const r of committed.data ?? []) {
      const k = r[key];
      if (!k) continue;
      const per = m.get(k) ?? new Map<string, number>();
      per.set(r.currency_code ?? "", (per.get(r.currency_code ?? "") ?? 0) + Number(r.amount));
      m.set(k, per);
    }
    const idr = (rows: typeof committed.data, k: string) =>
      (rows ?? []).filter((r) => r[key] === k).reduce((s, r) => s + Number(r.amount_base ?? 0), 0);
    return [...m.entries()].map(([k, per]) => ({ id: k, per, idr: idr(committed.data, k) })).sort((a, b) => b.idr - a.idr).slice(0, 5);
  };

  const owed = byCurrency((balances ?? []).map((b) => ({ currency: b.currency_code ?? "", amount: Number(b.outstanding_amount), base: 0 })));
  const overdue = byCurrency((balances ?? []).filter((b) => b.is_overdue).map((b) => ({ currency: b.currency_code ?? "", amount: Number(b.outstanding_amount), base: 0 })));
  const notInvoiced = byCurrency((poSums ?? []).map((p) => ({ currency: p.currency_code ?? "", amount: Number(p.not_invoiced), base: 0 })));
  const oldestDays = submitted?.[0]?.submitted_at ? Math.max(0, Math.floor((Date.parse(`${today}T23:59:59+07:00`) - Date.parse(submitted[0].submitted_at)) / 86_400_000)) : null;
  const lateCount = new Set((lateLines ?? []).map((l) => l.purchase_order_id)).size;
  const adjustBy = new Map<string, { count: number; qty: number }>();
  for (const a of adjustments ?? []) {
    const t = adjustBy.get(a.reason_category ?? "other") ?? { count: 0, qty: 0 };
    t.count += 1;
    t.qty += Number(a.quantity_delta);
    adjustBy.set(a.reason_category ?? "other", t);
  }
  const licenseCount = (state: string) => (licenses ?? []).filter((l) => l.expiry_state === state).length;
  const expiredActive = (licenses ?? []).filter((l) => l.expiry_state === "expired" && l.status === "active").length;

  return (
    <>
      <PageHeader title="Management overview" description="Read-only. Money is per currency, never added across currencies; the IDR figure uses recorded rates (D-44, Q-6). Every figure links to the list behind it." />
      <form method="get" className="mb-6 flex flex-wrap items-end gap-3" aria-label="Filters">
        <div className="grid gap-1.5"><Label htmlFor="from">From</Label><Input id="from" type="date" name="from" defaultValue={from} className="w-40" /></div>
        <div className="grid gap-1.5"><Label htmlFor="to">To</Label><Input id="to" type="date" name="to" defaultValue={to} className="w-40" /></div>
        <div className="grid gap-1.5">
          <Label htmlFor="project">Project</Label>
          <NativeSelect id="project" name="project" defaultValue={project} placeholder="All" className="w-auto max-w-64"
            options={(projects ?? []).map((p) => ({ value: p.id, label: `${p.project_code} · ${p.name}` }))} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="vendor">Vendor</Label>
          <NativeSelect id="vendor" name="vendor" defaultValue={vendor} placeholder="All" className="w-auto max-w-64"
            options={(vendors ?? []).map((v) => ({ value: v.id, label: v.name }))} />
        </div>
        <Button type="submit" variant="outline">Apply</Button>
      </form>

      <div className="grid gap-6">
        <Card>
          <CardHeader><CardTitle>Spend in the period</CardTitle></CardHeader>
          <CardContent className="grid gap-6">
            <div className="grid gap-4 md:grid-cols-3">
              {measures.map((m) => {
                const per = byCurrency(money(m.rows));
                const idr = [...per.values()].reduce((s, t) => s + t.base, 0);
                const unconverted = [...per.values()].reduce((s, t) => s + t.unconverted, 0);
                const converted = [...per.values()].reduce((s, t) => s + t.count, 0) - unconverted;
                return (
                  <Link key={m.key} href={`/reports/spending?${filterQuery({ measure: m.key })}`} className="grid content-start gap-1 rounded-md border p-4 hover:bg-muted/50">
                    <span className="text-sm font-medium">{m.label}</span>
                    <span className="text-xs text-muted-foreground">{m.hint}</span>
                    {!per.size && <span className="tabular text-lg">—</span>}
                    {[...per.entries()].map(([c, t]) => (
                      <span key={c} className="tabular text-lg font-semibold">{formatMoney(t.amount, c)}</span>
                    ))}
                    {per.size > 0 && (
                      <span className="tabular text-xs text-muted-foreground">
                        {converted > 0 ? `≈ ${formatMoney(idr, "IDR")} consolidated` : "No recorded rate"}
                        {unconverted > 0 && ` · ${unconverted} unconverted`}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
            {months.length > 0 && (
              <div className="grid gap-2">
                <p className="text-sm font-medium">Committed by month</p>
                <ul className="grid gap-1.5 text-sm">
                  {months.map((m) => (
                    <li key={m} className="grid grid-cols-[5rem_1fr] items-center gap-3">
                      <span className="tabular text-muted-foreground">{m}</span>
                      <span className="grid gap-1">
                        {trendCurrencies.map((c) => {
                          const v = monthly.get(m)?.get(c) ?? 0;
                          if (!v) return null;
                          return (
                            <span key={c} className="flex items-center gap-2">
                              <span className="h-2 rounded-sm bg-primary/70" style={{ width: `${Math.max(2, (v / (maxOf.get(c) || 1)) * 60)}%` }} />
                              <span className="tabular text-xs">{formatMoney(v, c)}</span>
                            </span>
                          );
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-muted-foreground">Bars compare months within one currency.</p>
              </div>
            )}
            <div className="grid gap-6 md:grid-cols-2">
              {([["Top vendors", "vendor_id", vendorName, "vendor"], ["Top projects", "project_id", projectName, "project"]] as const).map(([title, key, names, f]) => (
                <div key={key} className="grid content-start gap-2">
                  <p className="text-sm font-medium">{title} <span className="font-normal text-muted-foreground">· committed, ranked by IDR figure</span></p>
                  {(() => {
                    const rows = top(key);
                    return !rows.length ? <p className="text-sm text-muted-foreground">None in the period.</p> : (
                      <ul className="divide-y rounded-md border text-sm">
                        {rows.map((r) => (
                          <li key={r.id} className="flex flex-wrap justify-between gap-2 px-3 py-2">
                            <Link href={`/reports/spending?${filterQuery({ measure: "committed", [f]: r.id })}`} className="text-primary hover:underline">{names.get(r.id) ?? "—"}</Link>
                            <span className="tabular text-muted-foreground">{[...r.per.entries()].map(([c, v]) => formatMoney(v, c)).join(" · ")}</span>
                          </li>
                        ))}
                      </ul>
                    );
                  })()}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Section title="Decisions">
            <Figure href="/purchase-requests?status=submitted" label="Purchase requests awaiting a signed PO"
              value={String(submitted?.length ?? 0)} note={oldestDays != null ? `oldest ${oldestDays} days` : undefined} />
          </Section>
          <Section title="Obligations (now)">
            <Figure href="/reports/invoices" label="Outstanding payables" value={perCurrency(owed)} />
            <Figure href="/invoices?when=overdue" label="Overdue invoices" value={perCurrency(overdue)}
              note={`${[...overdue.values()].reduce((s, t) => s + t.count, 0)} invoices`} />
            <Figure href="/reports/purchase-orders?status=issued" label="Open PO value not yet invoiced" value={perCurrency(notInvoiced)} />
          </Section>
          <Section title="Supply (now)">
            <Figure href="/purchase-orders" label="Open POs past expected delivery" value={String(lateCount)} />
            <Figure href="/shipments?status=in_transit" label="Shipments in transit" value={String(inTransit ?? 0)} />
            <Figure href="/receiving?status=pending_inspection" label="Goods awaiting inspection" value={String(toInspect ?? 0)} />
          </Section>
          <Section title="Inventory">
            <Figure href="/reports/inventory?state=low" label="Products below minimum" value={String(new Set((low ?? []).map((l) => l.product_id)).size)} />
            <Figure href={`/reports/movements?${new URLSearchParams({ from, to, type: "adjustments" })}`} label="Adjustments in the period"
              value={String(adjustments?.length ?? 0)}
              note={[...adjustBy.entries()].map(([k, t]) => `${labelOf(REASON_CATEGORIES, k)}: ${t.count} (${t.qty > 0 ? "+" : ""}${t.qty})`).join(" · ") || undefined} />
          </Section>
          <Section title="Licenses (now)">
            <Figure href="/licenses?state=expiring_30" label="Expiring within 30 days" value={String(licenseCount("expiring_30"))} />
            <Figure href="/licenses?state=expiring_60" label="Expiring in 31–60 days" value={String(licenseCount("expiring_60"))} />
            <Figure href="/licenses?state=expiring_90" label="Expiring in 61–90 days" value={String(licenseCount("expiring_90"))} />
            <Figure href="/licenses?state=expired" label="Expired but still marked active" value={String(expiredActive)} />
          </Section>
          <Section title="Projects">
            <p className="text-sm text-muted-foreground">
              Lines ordered and received, committed and paid, per project: <Link href="/reports/projects" className="text-primary hover:underline">Project procurement status</Link>.
            </p>
          </Section>
          {!!roleChanges?.length && (
            <Section title="Recent role changes">
              <ul className="grid gap-1 text-sm">
                {roleChanges.map((r) => (
                  <li key={r.id}>
                    {r.actor?.full_name ?? "System"} {r.action === "insert" ? "granted" : "removed"}{" "}
                    <span className="font-medium">{((r.after_data ?? r.before_data) as { role_code?: string } | null)?.role_code}</span>
                    <span className="text-muted-foreground"> · {formatDateTime(r.occurred_at)}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      </div>
    </>
  );
}

function perCurrency(m: PerCurrency) {
  return m.size ? [...m.entries()].map(([c, t]) => formatMoney(t.amount, c)).join(" · ") : "—";
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="grid gap-3">{children}</CardContent>
    </Card>
  );
}

function Figure({ href, label, value, note }: { href: string; label: string; value: string; note?: string }) {
  return (
    <Link href={href} className="flex flex-wrap items-baseline justify-between gap-2 rounded-md px-2 py-1 hover:bg-muted/50">
      <span className="text-sm">{label}</span>
      <span className="text-right">
        <span className="tabular font-semibold">{value}</span>
        {note && <span className="block text-xs text-muted-foreground">{note}</span>}
      </span>
    </Link>
  );
}
