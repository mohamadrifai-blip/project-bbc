import { beforeAll, describe, expect, it } from "vitest";
import type { Role } from "@/lib/auth/permissions";
import { REPORTS, runReport, toCsv } from "@/lib/reports";
import { isLocal, serviceClient, signedIn } from "./local";

// Reports run with the signed-in user's own client, exactly as the page and the CSV route do.
describe.skipIf(!isLocal)("reports and exports (local Supabase)", () => {
  const suffix = Date.now().toString(36).toUpperCase();
  const today = new Date().toISOString().slice(0, 10);
  let vendorId = "";

  beforeAll(async () => {
    const admin = serviceClient();
    const [{ data: company }, { data: unit }, { data: category }] = await Promise.all([
      admin.from("companies").select("id").eq("code", "EX-ID").single(),
      admin.from("units").select("id").eq("code", "pcs").single(),
      admin.from("categories").select("id").eq("name", "Services").single(),
    ]);
    const { data: vendor, error: vErr } = await admin
      .from("vendors")
      .insert({ vendor_code: `RP${suffix}`, name: `Report Vendor ${suffix}`, vendor_type: "principal" })
      .select("id")
      .single();
    if (vErr) throw vErr;
    vendorId = vendor.id;
    // Two USD POs (one with a recorded rate) and one IDR PO for the same vendor.
    const pos = [
      { n: 1, currency: "USD", price: 100.1, rate: 16000 },
      { n: 2, currency: "USD", price: 250.25, rate: null },
      { n: 3, currency: "IDR", price: 1_500_000, rate: null },
    ];
    for (const p of pos) {
      const { data: po, error } = await admin
        .from("purchase_orders")
        .insert({
          po_number: `RP-${suffix}-${p.n}`, company_id: company!.id, vendor_id: vendorId, currency_code: p.currency, po_date: today,
          status: "issued", is_legacy: true, issued_at: new Date().toISOString(),
          exchange_rate_to_base: p.rate, exchange_rate_date: p.rate ? today : null,
        })
        .select("id")
        .single();
      if (error) throw error;
      const { error: lineErr } = await admin.from("purchase_order_items").insert({
        purchase_order_id: po.id, line_no: 1, category_id: category!.id, tracking_type: "non_stock",
        description: "Report service", quantity_ordered: 3, unit_id: unit!.id, unit_price: p.price,
      });
      if (lineErr) throw lineErr;
    }
  });

  const run = async (role: Role, id: string, filters = {}) => runReport(id, await signedIn(role), [role], filters);

  it("reconciles report totals with the rows listed and with the source view, per currency", async () => {
    const report = await run("approver", "spending", { measure: "committed", vendor: vendorId });
    expect(report).not.toBeNull();
    expect(report!.rows).toHaveLength(3);
    const sum = (currency: string) =>
      Math.round(report!.rows.filter((r) => r.currency === currency).reduce((s, r) => s + Number(r.amount), 0) * 100) / 100;
    const usd = report!.totals.find((t) => t.currency === "USD")!;
    const idr = report!.totals.find((t) => t.currency === "IDR")!;
    expect(usd.values.amount).toBe(sum("USD"));
    expect(idr.values.amount).toBe(sum("IDR"));
    expect(usd.values.amount).toBe(1051.05); // 3 × 100.10 + 3 × 250.25
    expect(usd.values.unconverted).toBe(1);
    expect(usd.values.amount_idr).toBe(4_804_800); // only the PO with a recorded rate
    const { data: facts } = await serviceClient().from("spend_committed").select("currency_code, amount").eq("vendor_id", vendorId);
    expect(facts!.filter((f) => f.currency_code === "IDR").reduce((s, f) => s + Number(f.amount), 0)).toBe(idr.values.amount);
  });

  it("applies the active filters to the export", async () => {
    const report = await run("procurement", "purchase-orders", { vendor: vendorId, status: "issued" });
    expect(report!.rows.map((r) => r.po).sort()).toEqual([`RP-${suffix}-1`, `RP-${suffix}-2`, `RP-${suffix}-3`]);
    const csv = toCsv(report!.def.title, report!.def.measure(report!.filters), "Vendor: test", "now", report!);
    expect(csv).toContain("Filters: Vendor: test");
    expect(csv).toContain("Total USD");
  });

  it.each(REPORTS.map((r) => r.id))("runs the %s report without a query error", async (id) => {
    const report = await run("admin", id);
    expect(report).not.toBeNull();
    expect(report!.columns.length).toBeGreaterThan(0);
  });

  it("refuses reports a role may not see", async () => {
    expect(await run("project", "spending")).toBeNull();
    expect(await run("warehouse", "licenses")).toBeNull();
    expect(await run("shipping", "assets")).toBeNull();
  });

  it("exports no amount columns to a non-commercial role", async () => {
    const commercial = await run("procurement", "projects");
    const project = await run("project", "projects");
    expect(commercial!.columns.map((c) => c.key)).toContain("committed");
    for (const r of [project!, (await run("project", "licenses"))!]) {
      expect(r.columns.some((c) => c.kind === "money")).toBe(false);
      expect(toCsv("t", "m", "", "now", r)).not.toMatch(/Committed|Paid|renewal cost/i);
    }
  });

  it("shows a non-commercial role nothing through the spend views even when queried directly", async () => {
    const shipping = await signedIn("shipping");
    const { data } = await shipping.from("spend_committed").select("amount").eq("vendor_id", vendorId);
    expect(data ?? []).toHaveLength(0);
  });
});
