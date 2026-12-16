import { readFileSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";

// Runs against the LOCAL Supabase only (seeded users, supabase/seed.sql); skipped anywhere else.
const env = Object.fromEntries(
  (() => {
    try {
      return readFileSync(".env.local", "utf8").split("\n");
    } catch {
      return [];
    }
  })()
    .map((l) => l.match(/^([A-Z_]+)=(.*)$/))
    .filter((m): m is RegExpMatchArray => !!m)
    .map((m) => [m[1], m[2].trim()]),
);
const url = env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const isLocal = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url);
const SEED_PASSWORD = "LocalDev-Only-1";

async function signedIn(role: string) {
  const client = createClient<Database>(url, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { error } = await client.auth.signInWithPassword({ email: `${role}@example.test`, password: SEED_PASSWORD });
  if (error) throw error;
  return client;
}

describe.skipIf(!isLocal)("finance (local Supabase)", () => {
  const suffix = Date.now().toString(36).toUpperCase();
  let procurement: SupabaseClient<Database>;
  let poId = "";
  let invoiceId = "";

  beforeAll(async () => {
    // Setup as the local service role: a legacy PO of USD 100.00 from a new vendor.
    const admin = createClient<Database>(url, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    const [{ data: company }, { data: unit }, { data: category }] = await Promise.all([
      admin.from("companies").select("id").eq("code", "EX-ID").single(),
      admin.from("units").select("id").eq("code", "pcs").single(),
      admin.from("categories").select("id").eq("name", "Hardware").single(),
    ]);
    const { data: vendor, error: vErr } = await admin
      .from("vendors")
      .insert({ vendor_code: `IT${suffix}`, name: `Integration Vendor ${suffix}`, vendor_type: "principal" })
      .select("id")
      .single();
    if (vErr) throw vErr;
    const { data: po, error: poErr } = await admin
      .from("purchase_orders")
      .insert({
        po_number: `IT-PO-${suffix}`, company_id: company!.id, vendor_id: vendor.id, currency_code: "USD",
        po_date: new Date().toISOString().slice(0, 10), status: "issued", is_legacy: true, issued_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (poErr) throw poErr;
    poId = po.id;
    const { error: lineErr } = await admin.from("purchase_order_items").insert({
      purchase_order_id: poId, line_no: 1, category_id: category!.id, tracking_type: "non_stock",
      description: "Integration service", quantity_ordered: 1, unit_id: unit!.id, unit_price: 100,
    });
    if (lineErr) throw lineErr;

    procurement = await signedIn("procurement");
    const { data, error } = await procurement.rpc("record_invoice", {
      p_purchase_order_id: poId, p_vendor_invoice_number: `IT-INV-${suffix}`, p_invoice_type: "standard",
      p_invoice_date: new Date().toISOString().slice(0, 10), p_due_date: null as unknown as string,
      p_subtotal: 100, p_tax_amount: 0, p_other_charges: 0, p_total_amount: 100,
      p_withholding_tax_amount: 0, p_down_payment_deducted: 0, p_notes: null as unknown as string,
    });
    if (error) throw error;
    invoiceId = data;
  });

  it("lets only one of two simultaneous payments through when together they would overpay", async () => {
    const pay = () =>
      procurement.rpc("record_payment", {
        p_invoice_id: invoiceId, p_payment_date: new Date().toISOString().slice(0, 10), p_amount: 60,
        p_payment_method: "bank_transfer", p_payer_company_id: null as unknown as string, p_payment_reference: null as unknown as string,
        p_remittance_info: null as unknown as string, p_charge_bearer: null as unknown as string,
        p_exchange_rate_to_base: null as unknown as number, p_exchange_rate_date: null as unknown as string, p_notes: null as unknown as string,
      });
    const results = await Promise.all([pay(), pay()]);
    expect(results.filter((r) => !r.error)).toHaveLength(1);
    expect(results.find((r) => r.error)?.error?.message).toMatch(/more than the outstanding/);
    const { data } = await procurement.from("invoice_balances").select("paid_amount, outstanding_amount").eq("invoice_id", invoiceId).single();
    expect(data).toEqual({ paid_amount: 60, outstanding_amount: 40 });
  });

  it("hides invoices, payments and balances from a Project user, who still tracks the PO", async () => {
    const project = await signedIn("project");
    for (const table of ["invoices", "payments", "invoice_balances", "po_financial_summary", "purchase_order_totals"] as const) {
      // Untyped on purpose: the union of tables and views has no common overload.
      const { data, error } = await (project as unknown as SupabaseClient).from(table).select("*").limit(5);
      expect(error, table).toBeNull();
      expect(data, table).toEqual([]);
    }
    const { data: tracking } = await project.from("po_tracking").select("*").eq("purchase_order_id", poId);
    expect(tracking).toHaveLength(1);
    expect(Object.keys(tracking![0]).some((k) => /price|total|amount|rate/.test(k))).toBe(false);
  });
});
