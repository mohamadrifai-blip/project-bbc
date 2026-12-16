import Link from "next/link";
import { Status } from "@/components/status";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/format";
import { PO_STATUS } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

/** POs of a requirement or project, from po_tracking (no amounts). Renders nothing for roles the view does not serve. */
export async function PurchaseOrdersPanel({ requirementId, projectId }: { requirementId?: string; projectId?: string }) {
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
  return (
    <Card>
      <CardHeader><CardTitle>Purchase orders</CardTitle></CardHeader>
      <CardContent>
        <ul className="divide-y rounded-md border text-sm">
          {rows.map((p) => (
            <li key={p.purchase_order_id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <div>
                <Link href={`/purchase-orders/${p.purchase_order_id}`} className="font-medium text-primary hover:underline">{p.po_number}</Link>{" "}
                <span className="text-muted-foreground">{p.vendor_name}{projectId && p.requirement_code ? ` · ${p.requirement_code}` : ""}</span>
                <span className="block text-xs text-muted-foreground">
                  PO date {formatDate(p.po_date)}{p.expected_delivery_date && ` · expected ${formatDate(p.expected_delivery_date)}`}
                </span>
              </div>
              {p.status && <Status map={PO_STATUS} value={p.status} />}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
