import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { PoFacts, RequirementFacts } from "@/lib/stage";

type Client = Awaited<ReturnType<typeof createClient>>;

/**
 * Receiving, money and shipment facts for the given purchase orders, read with the caller's
 * session. Views the role cannot read come back empty and the stage stays less detailed.
 */
export async function loadPoFacts(supabase: Client, pos: { id: string; status: string }[]): Promise<Map<string, PoFacts>> {
  const ids = pos.map((p) => p.id);
  const facts = new Map<string, PoFacts>(pos.map((p) => [p.id, { status: p.status, lines: [], money: null, shipments: [] }]));
  if (!ids.length) return facts;
  const [{ data: lines }, { data: money }, { data: shipped }] = await Promise.all([
    supabase.from("po_line_progress").select("purchase_order_id, received_state, quantity_pending_inspection").in("purchase_order_id", ids),
    supabase.from("po_financial_summary").select("purchase_order_id, invoice_count, not_invoiced, outstanding").in("purchase_order_id", ids),
    supabase
      .from("shipment_items")
      .select("shipments(status), purchase_order_items!inner(purchase_order_id)")
      .in("purchase_order_items.purchase_order_id", ids),
  ]);
  for (const l of lines ?? []) if (l.purchase_order_id) facts.get(l.purchase_order_id)?.lines.push({ received_state: l.received_state ?? "not_received", quantity_pending_inspection: l.quantity_pending_inspection });
  for (const m of money ?? []) {
    const f = m.purchase_order_id ? facts.get(m.purchase_order_id) : undefined;
    if (f) f.money = { invoice_count: m.invoice_count, not_invoiced: m.not_invoiced, outstanding: m.outstanding };
  }
  for (const s of shipped ?? []) {
    const f = facts.get(s.purchase_order_items?.purchase_order_id ?? "");
    if (f && s.shipments) f.shipments?.push({ status: s.shipments.status });
  }
  return facts;
}

/**
 * Quotation, review and purchase-request facts for the given requirements, read with the caller's
 * session. `commercial` is false for roles that cannot read purchase requests: those requirements
 * fall back to rule Q10 ("With Procurement").
 */
export async function loadRequirementFacts(
  supabase: Client,
  reqs: { id: string; status: string }[],
  commercial: boolean,
): Promise<Map<string, RequirementFacts>> {
  const ids = reqs.filter((r) => r.status === "in_progress").map((r) => r.id);
  const facts = new Map<string, RequirementFacts>(
    reqs.map((r) => [
      r.id,
      {
        status: r.status,
        quotations: ids.includes(r.id) ? [] : undefined,
        purchaseRequests: ids.includes(r.id) && commercial ? [] : undefined,
        reviewDepartment: null,
      },
    ]),
  );
  if (!ids.length) return facts;
  const [{ data: quotes }, { data: reviews }, { data: prs }] = await Promise.all([
    supabase.from("quotations").select("id, requirement_id, status").in("requirement_id", ids),
    supabase.from("technical_reviews").select("requirement_id, quotation_id, department").in("requirement_id", ids).eq("status", "pending"),
    commercial
      ? supabase.from("purchase_requests").select("requirement_id, status, purchase_orders(id, status)").in("requirement_id", ids)
      : Promise.resolve({ data: null }),
  ]);
  const pending = new Set((reviews ?? []).map((r) => r.quotation_id));
  // The owner of a pending review is that review's department (a requirement may need several).
  for (const r of reviews ?? []) {
    const f = facts.get(r.requirement_id);
    if (f && !f.reviewDepartment && (r.department === "rnd" || r.department === "developer" || r.department === "project")) f.reviewDepartment = r.department;
  }
  for (const q of quotes ?? []) facts.get(q.requirement_id)?.quotations?.push({ status: q.status, reviewPending: pending.has(q.id) });
  const pos = await loadPoFacts(supabase, (prs ?? []).flatMap((p) => p.purchase_orders ?? []));
  for (const p of prs ?? []) {
    const po = p.purchase_orders?.[0];
    facts.get(p.requirement_id)?.purchaseRequests?.push({ status: p.status, po: po ? pos.get(po.id) : null });
  }
  return facts;
}
