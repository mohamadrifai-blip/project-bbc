import Link from "next/link";
import { NextStep } from "@/components/next-step";
import { Section } from "@/components/section";
import { StageLine } from "@/components/stage-line";
import { requireUser } from "@/lib/auth/current-user";
import { formatDate } from "@/lib/format";
import { isMine, stageOfPurchaseOrder } from "@/lib/stage";
import { loadPoFacts } from "@/lib/stage-data";
import { createClient } from "@/lib/supabase/server";

/** POs of a requirement or project, from po_tracking (no amounts), with where each one is. Renders nothing for roles the view does not serve. */
export async function PurchaseOrdersPanel({ requirementId, projectId }: { requirementId?: string; projectId?: string }) {
  const user = await requireUser();
  const supabase = await createClient();
  let query = supabase
    .from("po_tracking")
    .select("purchase_order_id, po_number, status, po_date, expected_delivery_date, vendor_name, requirement_code")
    .eq("line_no", 1)
    .order("po_date", { ascending: false });
  if (requirementId) query = query.eq("requirement_id", requirementId);
  if (projectId) query = query.eq("project_id", projectId);
  const { data: rows } = await query;
  if (!rows?.length) return null;
  const facts = await loadPoFacts(
    supabase,
    rows.flatMap((p) => (p.purchase_order_id && p.status ? [{ id: p.purchase_order_id, status: p.status }] : [])),
  );
  return (
    <Section title="Purchase orders" count={rows.length}>
      <ul className="divide-y text-sm">
        {rows.map((p) => {
          const f = p.purchase_order_id ? facts.get(p.purchase_order_id) : undefined;
          const progress = f ? stageOfPurchaseOrder(f) : null;
          return (
            <li key={p.purchase_order_id} className="grid gap-2 py-2.5 md:grid-cols-[minmax(0,1fr)_auto_10rem] md:items-center md:gap-6">
              <div className="min-w-0">
                <Link href={`/purchase-orders/${p.purchase_order_id}`} className="font-mono font-medium text-primary hover:underline">{p.po_number}</Link>{" "}
                <span className="text-muted-foreground">{p.vendor_name}{projectId && p.requirement_code ? ` · ${p.requirement_code}` : ""}</span>
                <span className="block text-xs text-muted-foreground">
                  PO date {formatDate(p.po_date)}{p.expected_delivery_date && ` · expected ${formatDate(p.expected_delivery_date)}`}
                </span>
              </div>
              {progress && <StageLine stage={progress.stage} next={progress.next} />}
              {progress && <NextStep step={progress.next} mine={!!progress.next && isMine(progress.next.owner, user.roles)} />}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
