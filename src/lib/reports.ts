import type { SupabaseClient } from "@supabase/supabase-js";
import { ArrowLeftRight, Boxes, ChartColumn, Columns3, FolderKanban, HardDrive, KeyRound, type LucideIcon, Receipt, ShoppingCart, Store } from "lucide-react";
import { COMMERCIAL_READ_ROLES, hasAnyRole, ROLES, type Role } from "@/lib/auth/permissions";
import { ASSET_STATUS, EXPIRY_STATE, MOVEMENT_TYPES, OWNERSHIP, PAYMENT_STATE, PO_STATUS, QUOTATION_STATUS, toOptions } from "@/lib/status";
import type { Database } from "@/lib/supabase/database.types";

/**
 * The 10 reports (IMPROVED_IA §4.14). Each report runs through the caller's own client, so RLS applies to the page,
 * the print view and the CSV export alike (RLS_PERMISSION_MATRIX row 27). Money totals are summed per currency
 * from the rows shown, so a total always reconciles with its detail list (PRD §5.2).
 */

type Client = SupabaseClient<Database>;
export type Cell = string | number | null;
export type Row = Record<string, Cell> & { _href?: string | null };
export type Column = { key: string; label: string; kind?: "text" | "money" | "quantity" | "date" | "number" };
export type FilterName = "from" | "to" | "measure" | "company" | "vendor" | "project" | "status" | "state" | "location" | "type" | "ownership";
export type Filters = Partial<Record<FilterName, string>>;
export type ReportResult = { columns: Column[]; rows: Row[]; totals: { currency: string; values: Record<string, number> }[] };

type Context = { client: Client; roles: readonly Role[]; filters: Filters; commercial: boolean };
export const REPORT_CATEGORIES = ["Finance", "Sourcing", "Inventory"] as const;
export type ReportDef = {
  id: string;
  title: string;
  description: string;
  /** How the Reports index shows it: section, icon and a short form of the measure. */
  category: (typeof REPORT_CATEGORIES)[number];
  icon: LucideIcon;
  tag: string;
  measure: (filters: Filters) => string;
  roles: readonly Role[];
  filters: FilterName[];
  run: (ctx: Context) => Promise<ReportResult>;
};

export const MEASURES = [
  { value: "committed", label: "Committed (issued POs, by PO date)" },
  { value: "invoiced", label: "Invoiced (recorded invoices net of down payments, by invoice date)" },
  { value: "paid", label: "Paid (posted payments, by payment date)" },
];

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/** Totals per currency over the money columns (and over `amount_idr`, which is already in IDR). */
function totalsOf(columns: Column[], rows: Row[]): ReportResult["totals"] {
  const money = columns.filter((c) => c.kind === "money" && c.key !== "amount_idr").map((c) => c.key);
  if (!money.length) return [];
  const by = new Map<string, Record<string, number>>();
  for (const r of rows) {
    const currency = String(r.currency ?? "");
    if (!currency) continue;
    const t = by.get(currency) ?? Object.fromEntries(money.map((k) => [k, 0]));
    for (const k of money) t[k] = Math.round((t[k] + Number(r[k] ?? 0)) * 100) / 100;
    if (columns.some((c) => c.key === "amount_idr")) {
      t.amount_idr = Math.round(((t.amount_idr ?? 0) + Number(r.amount_idr ?? 0)) * 100) / 100;
      t.unconverted = (t.unconverted ?? 0) + (r.amount_idr == null ? 1 : 0);
    }
    by.set(currency, t);
  }
  return [...by.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([currency, values]) => ({ currency, values }));
}

/** A report must not show a failed query as an empty list. */
function must<T>(r: { data: T; error: { message: string } | null }): { data: T } {
  if (r.error) throw new Error(`Report query failed: ${r.error.message}`);
  return r;
}

function result(columns: Column[], rows: Row[]): ReportResult {
  return { columns, rows, totals: totalsOf(columns, rows) };
}

async function names(client: Client) {
  const [{ data: vendors }, { data: projects }, { data: companies }] = await Promise.all([
    client.from("vendors").select("id, name"),
    client.from("projects").select("id, project_code"),
    client.from("companies").select("id, code"),
  ]);
  return {
    vendor: new Map((vendors ?? []).map((v) => [v.id, v.name])),
    project: new Map((projects ?? []).map((p) => [p.id, p.project_code])),
    company: new Map((companies ?? []).map((c) => [c.id, c.code])),
  };
}

const ALL_OPERATIONAL = ROLES;

export const REPORTS: ReportDef[] = [
  {
    id: "spending",
    title: "Procurement spending",
    description: "Each purchase order, invoice or payment in the period, in its own currency, with its IDR figure where a rate was recorded.",
    category: "Finance",
    icon: ChartColumn,
    tag: "Committed, invoiced, paid",
    measure: (f) => MEASURES.find((m) => m.value === (f.measure || "committed"))?.label ?? "",
    roles: COMMERCIAL_READ_ROLES,
    filters: ["measure", "from", "to", "company", "vendor", "project"],
    async run({ client, filters: f }) {
      const n = await names(client);
      const measure = f.measure === "invoiced" || f.measure === "paid" ? f.measure : "committed";
      const view = measure === "committed" ? "spend_committed" : measure === "invoiced" ? "spend_invoiced" : "spend_paid";
      let q = (client as unknown as SupabaseClient).from(view).select("*").order("spend_date").limit(5000);
      if (f.from) q = q.gte("spend_date", f.from);
      if (f.to) q = q.lte("spend_date", f.to);
      if (f.company) q = q.eq("company_id", f.company);
      if (f.vendor) q = q.eq("vendor_id", f.vendor);
      if (f.project) q = q.eq("project_id", f.project);
      const { data } = must(await q);
      type Fact = { spend_date: string; company_id: string; vendor_id: string; project_id: string | null; currency_code: string; amount: number;
        amount_base: number | null; purchase_order_id?: string; po_number?: string; invoice_id?: string; vendor_invoice_number?: string; payment_id?: string };
      const rows = ((data ?? []) as Fact[]).map((r) => ({
        date: r.spend_date,
        reference: measure === "committed" ? (r.po_number ?? "") : measure === "invoiced" ? (r.vendor_invoice_number ?? "") : `Payment on ${r.vendor_invoice_number}`,
        vendor: n.vendor.get(r.vendor_id) ?? "",
        project: (r.project_id && n.project.get(r.project_id)) || "",
        company: n.company.get(r.company_id) ?? "",
        currency: r.currency_code,
        amount: Number(r.amount),
        amount_idr: r.amount_base == null ? null : Number(r.amount_base),
        _href: measure === "committed" ? `/purchase-orders/${r.purchase_order_id}` : `/invoices/${r.invoice_id}`,
      }));
      return result(
        [
          { key: "date", label: "Date", kind: "date" },
          { key: "reference", label: measure === "committed" ? "PO" : "Invoice" },
          { key: "vendor", label: "Vendor" },
          { key: "project", label: "Project" },
          { key: "company", label: "Company" },
          { key: "currency", label: "Currency" },
          { key: "amount", label: "Amount", kind: "money" },
          { key: "amount_idr", label: "IDR (recorded rate)", kind: "money" },
        ],
        rows,
      );
    },
  },
  {
    id: "quotations",
    title: "Quotation comparison",
    description: "Active and superseded quotations per requirement, with their totals and validity.",
    category: "Sourcing",
    icon: Columns3,
    tag: "Quoted totals",
    measure: () => "Quoted totals, per requirement",
    roles: COMMERCIAL_READ_ROLES,
    filters: ["from", "to", "vendor", "project", "status"],
    async run({ client, filters: f }) {
      let q = client
        .from("quotations")
        .select("id, quotation_date, valid_until, currency_code, revision_number, status, vendor_id, vendors(name), requirements!inner(id, requirement_code, title, project_id, projects(project_code))")
        .order("quotation_date", { ascending: false })
        .limit(5000);
      if (f.from) q = q.gte("quotation_date", f.from);
      if (f.to) q = q.lte("quotation_date", f.to);
      if (f.vendor) q = q.eq("vendor_id", f.vendor);
      if (f.project) q = q.eq("requirements.project_id", f.project);
      if (f.status) q = q.eq("status", f.status);
      const { data } = must(await q);
      const ids = (data ?? []).map((r) => r.id);
      const { data: totals } = ids.length ? must(await client.from("quotation_totals").select("quotation_id, total").in("quotation_id", ids)) : { data: [] };
      const totalOf = new Map((totals ?? []).map((t) => [t.quotation_id, Number(t.total)]));
      const rows = (data ?? [])
        .map((r) => ({
          requirement: r.requirements?.requirement_code ?? "",
          title: r.requirements?.title ?? "",
          project: r.requirements?.projects?.project_code ?? "",
          vendor: r.vendors?.name ?? "",
          revision: r.revision_number,
          date: r.quotation_date,
          valid_until: r.valid_until,
          status: r.status,
          currency: r.currency_code,
          total: totalOf.get(r.id) ?? 0,
          _href: `/quotations/${r.id}`,
        }))
        .sort((a, b) => a.requirement.localeCompare(b.requirement) || a.total - b.total);
      return result(
        [
          { key: "requirement", label: "Requirement" },
          { key: "title", label: "Title" },
          { key: "project", label: "Project" },
          { key: "vendor", label: "Vendor" },
          { key: "revision", label: "Rev.", kind: "number" },
          { key: "date", label: "Date", kind: "date" },
          { key: "valid_until", label: "Valid until", kind: "date" },
          { key: "status", label: "Status" },
          { key: "currency", label: "Currency" },
          { key: "total", label: "Total", kind: "money" },
        ],
        rows,
      );
    },
  },
  {
    id: "purchase-orders",
    title: "Purchase orders",
    description: "Each PO with its total, how much is invoiced and paid, and what is still outstanding.",
    category: "Finance",
    icon: ShoppingCart,
    tag: "Committed",
    measure: () => "Committed (PO total, by PO date)",
    roles: COMMERCIAL_READ_ROLES,
    filters: ["from", "to", "company", "vendor", "project", "status"],
    async run({ client, filters: f }) {
      const n = await names(client);
      let q = client
        .from("purchase_orders")
        .select("id, po_number, po_date, status, currency_code, vendor_id, company_id, expected_delivery_date, purchase_requests(requirements(project_id))")
        .order("po_date")
        .limit(5000);
      if (f.from) q = q.gte("po_date", f.from);
      if (f.to) q = q.lte("po_date", f.to);
      if (f.company) q = q.eq("company_id", f.company);
      if (f.vendor) q = q.eq("vendor_id", f.vendor);
      if (f.status) q = q.eq("status", f.status);
      const { data } = must(await q);
      const pos = (data ?? []).filter((p) => !f.project || p.purchase_requests?.requirements?.project_id === f.project);
      const ids = pos.map((p) => p.id);
      const { data: sums } = ids.length ? must(await client.from("po_financial_summary").select("*").in("purchase_order_id", ids)) : { data: [] };
      const sumOf = new Map((sums ?? []).map((s) => [s.purchase_order_id, s]));
      const rows = pos.map((p) => {
        const s = sumOf.get(p.id);
        const projectId = p.purchase_requests?.requirements?.project_id;
        return {
          po: p.po_number,
          date: p.po_date,
          vendor: n.vendor.get(p.vendor_id) ?? "",
          project: (projectId && n.project.get(projectId)) || "",
          company: n.company.get(p.company_id) ?? "",
          status: p.status,
          expected: p.expected_delivery_date,
          currency: p.currency_code,
          total: Number(s?.total ?? 0),
          invoiced: Number(s?.invoiced_net ?? 0),
          paid: Number(s?.paid ?? 0),
          outstanding: Number(s?.outstanding ?? 0),
          not_invoiced: Number(s?.not_invoiced ?? 0),
          _href: `/purchase-orders/${p.id}`,
        };
      });
      return result(
        [
          { key: "po", label: "PO" },
          { key: "date", label: "PO date", kind: "date" },
          { key: "vendor", label: "Vendor" },
          { key: "project", label: "Project" },
          { key: "company", label: "Company" },
          { key: "status", label: "Status" },
          { key: "expected", label: "Expected", kind: "date" },
          { key: "currency", label: "Currency" },
          { key: "total", label: "Total", kind: "money" },
          { key: "invoiced", label: "Invoiced", kind: "money" },
          { key: "paid", label: "Paid", kind: "money" },
          { key: "outstanding", label: "Outstanding", kind: "money" },
          { key: "not_invoiced", label: "Not invoiced", kind: "money" },
        ],
        rows,
      );
    },
  },
  {
    id: "invoices",
    title: "Invoices & payments",
    description: "Recorded invoices with paid and outstanding amounts, and the age of what is overdue.",
    category: "Finance",
    icon: Receipt,
    tag: "Invoiced, paid",
    measure: () => "Invoiced (by invoice date) and paid",
    roles: COMMERCIAL_READ_ROLES,
    filters: ["from", "to", "company", "vendor", "state"],
    async run({ client, filters: f }) {
      const n = await names(client);
      let q = client
        .from("invoices")
        .select("id, vendor_invoice_number, invoice_date, due_date, currency_code, vendor_id, company_id, purchase_orders(po_number), shipments(shipment_number)")
        .eq("status", "recorded")
        .order("invoice_date")
        .limit(5000);
      if (f.from) q = q.gte("invoice_date", f.from);
      if (f.to) q = q.lte("invoice_date", f.to);
      if (f.company) q = q.eq("company_id", f.company);
      if (f.vendor) q = q.eq("vendor_id", f.vendor);
      const { data } = must(await q);
      const ids = (data ?? []).map((i) => i.id);
      const { data: balances } = ids.length ? must(await client.from("invoice_balances").select("*").in("invoice_id", ids)) : { data: [] };
      const balanceOf = new Map((balances ?? []).map((b) => [b.invoice_id, b]));
      const now = today();
      const rows = (data ?? [])
        .map((i) => {
          const b = balanceOf.get(i.id);
          const overdue = b?.is_overdue && i.due_date ? daysBetween(i.due_date, now) : 0;
          return {
            invoice: i.vendor_invoice_number,
            vendor: n.vendor.get(i.vendor_id) ?? "",
            for: i.purchase_orders?.po_number ?? i.shipments?.shipment_number ?? "",
            company: n.company.get(i.company_id) ?? "",
            date: i.invoice_date,
            due: i.due_date,
            state: b?.payment_state ?? "",
            currency: i.currency_code,
            payable: Number(b?.payable_amount ?? 0),
            paid: Number(b?.paid_amount ?? 0),
            outstanding: Number(b?.outstanding_amount ?? 0),
            days_overdue: overdue,
            ageing: !overdue ? (Number(b?.outstanding_amount ?? 0) > 0 ? "Not due" : "") : overdue <= 30 ? "1–30" : overdue <= 60 ? "31–60" : overdue <= 90 ? "61–90" : "Over 90",
            _href: `/invoices/${i.id}`,
          };
        })
        .filter((r) => !f.state || r.state === f.state);
      return result(
        [
          { key: "invoice", label: "Invoice" },
          { key: "vendor", label: "Vendor" },
          { key: "for", label: "PO or shipment" },
          { key: "company", label: "Company" },
          { key: "date", label: "Date", kind: "date" },
          { key: "due", label: "Due", kind: "date" },
          { key: "state", label: "State" },
          { key: "currency", label: "Currency" },
          { key: "payable", label: "Payable", kind: "money" },
          { key: "paid", label: "Paid", kind: "money" },
          { key: "outstanding", label: "Outstanding", kind: "money" },
          { key: "days_overdue", label: "Days overdue", kind: "number" },
          { key: "ageing", label: "Ageing" },
        ],
        rows,
      );
    },
  },
  {
    id: "vendors",
    title: "Vendor purchase history",
    description: "Issued purchase orders per vendor and currency in the period.",
    category: "Sourcing",
    icon: Store,
    tag: "Committed",
    measure: () => "Committed (issued POs, by PO date)",
    roles: COMMERCIAL_READ_ROLES,
    filters: ["from", "to", "company", "vendor"],
    async run({ client, filters: f }) {
      const n = await names(client);
      let q = client.from("spend_committed").select("vendor_id, currency_code, amount, spend_date").limit(10000);
      if (f.from) q = q.gte("spend_date", f.from);
      if (f.to) q = q.lte("spend_date", f.to);
      if (f.company) q = q.eq("company_id", f.company);
      if (f.vendor) q = q.eq("vendor_id", f.vendor);
      const { data } = must(await q);
      const groups = new Map<string, Row & { first: string | null; last: string | null }>();
      for (const r of data ?? []) {
        const key = `${r.vendor_id}|${r.currency_code}`;
        const g = groups.get(key) ?? {
          vendor: n.vendor.get(r.vendor_id ?? "") ?? "", currency: r.currency_code, pos: 0, committed: 0, first: null, last: null, _href: `/vendors/${r.vendor_id}`,
        };
        g.pos = Number(g.pos) + 1;
        g.committed = Math.round((Number(g.committed) + Number(r.amount)) * 100) / 100;
        if (r.spend_date && (!g.first || r.spend_date < g.first)) g.first = r.spend_date;
        if (r.spend_date && (!g.last || r.spend_date > g.last)) g.last = r.spend_date;
        groups.set(key, g);
      }
      const rows = [...groups.values()].sort(
        (a, b) => String(a.vendor).localeCompare(String(b.vendor)) || String(a.currency).localeCompare(String(b.currency)),
      );
      return result(
        [
          { key: "vendor", label: "Vendor" },
          { key: "currency", label: "Currency" },
          { key: "pos", label: "POs", kind: "number" },
          { key: "committed", label: "Committed", kind: "money" },
          { key: "first", label: "First PO", kind: "date" },
          { key: "last", label: "Last PO", kind: "date" },
        ],
        rows,
      );
    },
  },
  {
    id: "inventory",
    title: "Inventory on hand",
    description: "Stock per product and location: on hand, reserved and available.",
    category: "Inventory",
    icon: Boxes,
    tag: "Quantity",
    measure: () => "Quantity",
    roles: ALL_OPERATIONAL,
    filters: ["location", "state"],
    async run({ client, filters: f }) {
      let q = client.from("stock_on_hand").select("*").order("product_name").order("location_code").limit(5000);
      if (f.location) q = q.eq("location_id", f.location);
      if (f.state === "low") q = q.eq("low_stock", true);
      const { data } = must(await q);
      const rows = (data ?? []).map((r) => ({
        product: r.product_name, sku: r.sku, tracking: r.tracking_type, location: r.location_code, unit: r.unit_code,
        on_hand: Number(r.on_hand), reserved: Number(r.reserved), available: Number(r.available),
        minimum: r.minimum_stock == null ? null : Number(r.minimum_stock), low: r.low_stock ? "Low" : "",
        _href: `/inventory/movements?product=${r.product_id}&location=${r.location_id}`,
      }));
      return result(
        [
          { key: "product", label: "Product" }, { key: "sku", label: "SKU" }, { key: "tracking", label: "Tracking" },
          { key: "location", label: "Location" }, { key: "unit", label: "Unit" },
          { key: "on_hand", label: "On hand", kind: "quantity" }, { key: "reserved", label: "Reserved", kind: "quantity" },
          { key: "available", label: "Available", kind: "quantity" }, { key: "minimum", label: "Minimum", kind: "quantity" },
          { key: "low", label: "Low stock" },
        ],
        rows,
      );
    },
  },
  {
    id: "movements",
    title: "Stock movements",
    description: "The stock ledger in the period, including adjustments with their reasons.",
    category: "Inventory",
    icon: ArrowLeftRight,
    tag: "Quantity",
    measure: () => "Quantity",
    roles: [...COMMERCIAL_READ_ROLES, "warehouse"],
    filters: ["from", "to", "location", "type", "project"],
    async run({ client, filters: f }) {
      let q = client
        .from("stock_movements")
        .select("id, movement_date, movement_type, quantity_delta, pic_name, reason_category, reason, products(name), inventory_locations(code), projects(project_code), assets(serial_number), creator:profiles!stock_movements_created_by_fkey(full_name)")
        .order("movement_date")
        .limit(10000);
      if (f.from) q = q.gte("movement_date", `${f.from}T00:00:00+07:00`);
      if (f.to) q = q.lte("movement_date", `${f.to}T23:59:59+07:00`);
      if (f.location) q = q.eq("location_id", f.location);
      if (f.type === "adjustments") q = q.in("movement_type", ["adjustment_in", "adjustment_out"]);
      else if (f.type) q = q.eq("movement_type", f.type);
      if (f.project) q = q.eq("project_id", f.project);
      const { data } = must(await q);
      const rows = (data ?? []).map((m) => ({
        date: m.movement_date.slice(0, 10), product: m.products?.name ?? "", serial: m.assets?.serial_number ?? "",
        location: m.inventory_locations?.code ?? "", type: m.movement_type, quantity: Number(m.quantity_delta),
        project: m.projects?.project_code ?? "", pic: m.pic_name, reason_category: m.reason_category, reason: m.reason,
        by: m.creator?.full_name ?? "",
      }));
      return result(
        [
          { key: "date", label: "Date", kind: "date" }, { key: "product", label: "Product" }, { key: "serial", label: "Serial" },
          { key: "location", label: "Location" }, { key: "type", label: "Type" }, { key: "quantity", label: "Quantity", kind: "quantity" },
          { key: "project", label: "Project" }, { key: "pic", label: "PIC" }, { key: "reason_category", label: "Reason category" },
          { key: "reason", label: "Reason" }, { key: "by", label: "By" },
        ],
        rows,
      );
    },
  },
  {
    id: "assets",
    title: "Asset register",
    description: "Every serial unit with its ownership, status and placement.",
    category: "Inventory",
    icon: HardDrive,
    tag: "Units",
    measure: () => "—",
    roles: ["admin", "procurement", "rnd", "developer", "project", "warehouse", "approver"],
    filters: ["state", "ownership", "location", "project"],
    async run({ client, filters: f }) {
      let q = client
        .from("assets")
        .select("id, serial_number, serial_source, asset_tag, ownership, status, received_at, products(name), inventory_locations(code), projects(project_code)")
        .order("serial_number")
        .limit(10000);
      if (f.state) q = q.eq("status", f.state);
      if (f.ownership) q = q.eq("ownership", f.ownership);
      if (f.location) q = q.eq("location_id", f.location);
      if (f.project) q = q.eq("project_id", f.project);
      const { data } = must(await q);
      const rows = (data ?? []).map((a) => ({
        serial: a.serial_number, source: a.serial_source, tag: a.asset_tag, product: a.products?.name ?? "", ownership: a.ownership,
        status: a.status, location: a.inventory_locations?.code ?? "", project: a.projects?.project_code ?? "", received: a.received_at,
        _href: `/assets/${a.id}`,
      }));
      return result(
        [
          { key: "serial", label: "Serial" }, { key: "source", label: "Serial source" }, { key: "tag", label: "Asset tag" },
          { key: "product", label: "Product" }, { key: "ownership", label: "Ownership" }, { key: "status", label: "Status" },
          { key: "location", label: "Location" }, { key: "project", label: "Project" }, { key: "received", label: "Received", kind: "date" },
        ],
        rows,
      );
    },
  },
  {
    id: "licenses",
    title: "License register & expiry",
    description: "Every license with its derived expiry state. Commercial roles also see the latest renewal cost.",
    category: "Inventory",
    icon: KeyRound,
    tag: "Expiry",
    measure: () => "— (renewal cost for commercial roles)",
    roles: ["admin", "procurement", "rnd", "developer", "project", "approver"],
    filters: ["state", "project", "vendor"],
    async run({ client, filters: f, commercial }) {
      let q = client
        .from("licenses")
        .select("id, license_reference, license_type, quantity_seats, start_date, expiry_date, project_id, vendor_id, products(name), vendors(name), projects(project_code), owner:profiles!licenses_owner_id_fkey(full_name)")
        .order("expiry_date", { nullsFirst: false })
        .limit(5000);
      if (f.project) q = q.eq("project_id", f.project);
      if (f.vendor) q = q.eq("vendor_id", f.vendor);
      const { data } = must(await q);
      const ids = (data ?? []).map((l) => l.id);
      const [{ data: overview }, { data: renewals }] = await Promise.all([
        ids.length ? client.from("license_overview").select("*").in("license_id", ids) : Promise.resolve({ data: [] }),
        commercial && ids.length
          ? client.from("license_renewals").select("license_id, renewal_date, renewal_cost, currency_code").in("license_id", ids).order("renewal_date")
          : Promise.resolve({ data: [] }),
      ]);
      const stateOf = new Map((overview ?? []).map((o) => [o.license_id, o]));
      const lastRenewal = new Map((renewals ?? []).map((r) => [r.license_id, r]));
      const rows = (data ?? [])
        .map((l) => {
          const o = stateOf.get(l.id);
          const r = lastRenewal.get(l.id);
          return {
            product: l.products?.name ?? "", reference: l.license_reference, type: l.license_type, seats: l.quantity_seats,
            start: l.start_date, expiry: l.expiry_date, state: o?.expiry_state ?? "", days: o?.days_to_expiry ?? null,
            owner: l.owner?.full_name ?? "", project: l.projects?.project_code ?? "", vendor: l.vendors?.name ?? "",
            ...(commercial ? { currency: r?.currency_code ?? null, renewal_cost: r?.renewal_cost == null ? null : Number(r.renewal_cost) } : {}),
            _href: `/licenses/${l.id}`,
          };
        })
        .filter((r) => !f.state || (f.state === "expiring" ? String(r.state).startsWith("expiring") : r.state === f.state));
      return result(
        [
          { key: "product", label: "Product" }, { key: "reference", label: "Reference" }, { key: "type", label: "Type" },
          { key: "seats", label: "Seats", kind: "number" }, { key: "start", label: "Start", kind: "date" }, { key: "expiry", label: "Expiry", kind: "date" },
          { key: "state", label: "State" }, { key: "days", label: "Days to expiry", kind: "number" }, { key: "owner", label: "Owner" },
          { key: "project", label: "Project" }, { key: "vendor", label: "Vendor" },
          ...(commercial ? [{ key: "currency", label: "Currency" }, { key: "renewal_cost", label: "Last renewal cost", kind: "money" as const }] : []),
        ],
        rows,
      );
    },
  },
  {
    id: "projects",
    title: "Project procurement status",
    description: "Per project: purchase orders, PO lines and how many are fully received. Commercial roles also see committed and paid, per currency.",
    category: "Sourcing",
    icon: FolderKanban,
    tag: "Lines, stages",
    measure: () => "Lines and stages; committed and paid for commercial roles",
    roles: [...COMMERCIAL_READ_ROLES, "project", "shipping"],
    filters: ["project"],
    async run({ client, filters: f, commercial }) {
      const n = await names(client);
      let q = client.from("po_line_progress").select("purchase_order_id, purchase_order_item_id, project_id, po_status, received_state").not("project_id", "is", null).limit(20000);
      if (f.project) q = q.eq("project_id", f.project);
      const { data: lines } = must(await q);
      const open = (lines ?? []).filter((l) => l.po_status !== "cancelled");
      let currencyOf = new Map<string, string>();
      const committed = new Map<string, number>();
      const paid = new Map<string, number>();
      if (commercial) {
        const [{ data: pos }, { data: c }, { data: p }] = await Promise.all([
          client.from("purchase_orders").select("id, currency_code"),
          client.from("spend_committed").select("project_id, currency_code, amount").not("project_id", "is", null),
          client.from("spend_paid").select("project_id, currency_code, amount").not("project_id", "is", null),
        ]);
        currencyOf = new Map((pos ?? []).map((po) => [po.id, po.currency_code]));
        for (const r of c ?? []) committed.set(`${r.project_id}|${r.currency_code}`, (committed.get(`${r.project_id}|${r.currency_code}`) ?? 0) + Number(r.amount));
        for (const r of p ?? []) paid.set(`${r.project_id}|${r.currency_code}`, (paid.get(`${r.project_id}|${r.currency_code}`) ?? 0) + Number(r.amount));
      }
      const groups = new Map<string, { project: string; currency: string; pos: Set<string>; lines: number; received: number; projectId: string }>();
      for (const l of open) {
        const currency = commercial ? (currencyOf.get(l.purchase_order_id ?? "") ?? "") : "";
        const key = `${l.project_id}|${currency}`;
        const g = groups.get(key) ?? { project: n.project.get(l.project_id ?? "") ?? "", currency, pos: new Set(), lines: 0, received: 0, projectId: l.project_id ?? "" };
        g.pos.add(l.purchase_order_id ?? "");
        g.lines += 1;
        if (l.received_state === "received") g.received += 1;
        groups.set(key, g);
      }
      const rows = [...groups.entries()]
        .map(([key, g]) => ({
          project: g.project,
          ...(commercial ? { currency: g.currency } : {}),
          pos: g.pos.size, lines: g.lines, received: g.received, not_received: g.lines - g.received,
          ...(commercial ? { committed: Math.round((committed.get(key) ?? 0) * 100) / 100, paid: Math.round((paid.get(key) ?? 0) * 100) / 100 } : {}),
          _href: `/projects/${g.projectId}`,
        }))
        .sort((a, b) => a.project.localeCompare(b.project));
      return result(
        [
          { key: "project", label: "Project" },
          ...(commercial ? [{ key: "currency", label: "Currency" }] : []),
          { key: "pos", label: "POs", kind: "number" }, { key: "lines", label: "PO lines", kind: "number" },
          { key: "received", label: "Lines received", kind: "number" }, { key: "not_received", label: "Lines not fully received", kind: "number" },
          ...(commercial ? [{ key: "committed", label: "Committed", kind: "money" as const }, { key: "paid", label: "Paid", kind: "money" as const }] : []),
        ],
        rows,
      );
    },
  },
];

type Option = { value: string; label: string };

/** The "status" and "state" choices differ per report; the rest are master lists. */
const STATUS_OPTIONS: Record<string, Option[]> = {
  quotations: toOptions(QUOTATION_STATUS),
  "purchase-orders": toOptions(PO_STATUS),
  invoices: toOptions(PAYMENT_STATE),
  inventory: [{ value: "low", label: "Low stock only" }],
  assets: toOptions(ASSET_STATUS),
  licenses: [{ value: "expiring", label: "Expiring ≤ 90 days" }, ...toOptions(EXPIRY_STATE)],
};

export const FILTER_LABELS: Record<FilterName, string> = {
  from: "From", to: "To", measure: "Measure", company: "Company", vendor: "Vendor", project: "Project",
  status: "Status", state: "State", location: "Location", type: "Type", ownership: "Ownership",
};

/** Choices for each select filter of a report, read through the caller's client (so RLS applies). */
export async function filterOptions(client: Client, def: ReportDef): Promise<Partial<Record<FilterName, Option[]>>> {
  const has = (f: FilterName) => def.filters.includes(f);
  const [companies, vendors, projects, locations] = await Promise.all([
    has("company") ? client.from("companies").select("id, code, legal_name").order("code") : null,
    has("vendor") ? client.from("vendors").select("id, name").order("name") : null,
    has("project") ? client.from("projects").select("id, project_code, name").order("project_code") : null,
    has("location") ? client.from("inventory_locations").select("id, code, name").order("code") : null,
  ]);
  return {
    measure: MEASURES,
    company: (companies?.data ?? []).map((c) => ({ value: c.id, label: `${c.code} · ${c.legal_name}` })),
    vendor: (vendors?.data ?? []).map((v) => ({ value: v.id, label: v.name })),
    project: (projects?.data ?? []).map((p) => ({ value: p.id, label: `${p.project_code} · ${p.name}` })),
    location: (locations?.data ?? []).map((l) => ({ value: l.id, label: `${l.code} · ${l.name}` })),
    status: STATUS_OPTIONS[def.id] ?? [],
    state: STATUS_OPTIONS[def.id] ?? [],
    type: [{ value: "adjustments", label: "Adjustments only" }, ...MOVEMENT_TYPES],
    ownership: OWNERSHIP,
  };
}

/** "Vendor: Acme; From: 2026-10-01", for the page and the CSV header. */
export function describeFilters(filters: Filters, options: Partial<Record<FilterName, Option[]>>) {
  return (Object.entries(filters) as [FilterName, string][])
    .filter(([, v]) => v)
    .map(([k, v]) => `${FILTER_LABELS[k]}: ${options[k]?.find((o) => o.value === v)?.label ?? v}`)
    .join("; ");
}

export const reportById = (id: string) => REPORTS.find((r) => r.id === id);
export const reportsFor = (roles: readonly Role[]) => REPORTS.filter((r) => hasAnyRole(roles, r.roles));

/** Runs a report for a user, or returns null when the role may not see it. */
export async function runReport(id: string, client: Client, roles: readonly Role[], filters: Filters) {
  const def = reportById(id);
  if (!def || !hasAnyRole(roles, def.roles)) return null;
  const clean = Object.fromEntries(Object.entries(filters).filter(([k, v]) => def.filters.includes(k as FilterName) && v)) as Filters;
  return { def, filters: clean, ...(await def.run({ client, roles, filters: clean, commercial: hasAnyRole(roles, COMMERCIAL_READ_ROLES) })) };
}

const csvCell = (v: Cell | undefined) => {
  if (v == null) return "";
  const s = String(v);
  return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) && typeof v === "string" ? `'${s}` : s).replace(/"/g, '""')}"` : s;
};

/** CSV with the report, its measure, the active filters and the generation time in the header (IA §4.14). */
export function toCsv(title: string, measure: string, filterText: string, generatedAt: string, r: ReportResult) {
  const lines = [
    [`Report: ${title}`], [`Measure: ${measure}`], [`Filters: ${filterText || "none"}`], [`Generated: ${generatedAt}`], [],
    r.columns.map((c) => c.label),
    ...r.rows.map((row) => r.columns.map((c) => row[c.key] ?? null)),
  ];
  for (const t of r.totals) lines.push(r.columns.map((c, i) => (i === 0 ? `Total ${t.currency}` : c.key === "currency" ? t.currency : (t.values[c.key] ?? null))));
  return lines.map((l) => l.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
