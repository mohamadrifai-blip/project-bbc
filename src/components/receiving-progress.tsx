import { ACTION_ICONS } from "@/components/icons";
import Link from "next/link";
import { Status } from "@/components/status";
import { buttonVariants } from "@/components/ui/button";
import { Section } from "@/components/section";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireUser } from "@/lib/auth/current-user";
import { CAN, hasAnyRole } from "@/lib/auth/permissions";
import { formatDate, formatDateTime, formatQuantity } from "@/lib/format";
import { RECEIPT_STATUS, RECEIVED_STATE, SHIPMENT_STATUS } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

const SERVICE = ["non_stock", "license"];

/** Shipped, received and open per PO line, with the PO's shipments and receipts (IA §4.8 "Lines"). No amounts. */
export async function ReceivingProgress({ poId }: { poId: string }) {
  const user = await requireUser();
  const supabase = await createClient();
  const [{ data: lines }, { data: receipts }] = await Promise.all([
    supabase.from("po_line_progress").select("*").eq("purchase_order_id", poId).order("line_no"),
    supabase
      .from("goods_receipts")
      .select("id, receipt_number, receipt_type, received_at, status, shipments(id, shipment_number)")
      .eq("purchase_order_id", poId)
      .order("received_at"),
  ]);
  if (!lines?.length) return null;
  const { data: shipped } = await supabase
    .from("shipment_items")
    .select("shipments(id, shipment_number, status, eta)")
    .in("purchase_order_item_id", lines.map((l) => l.purchase_order_item_id ?? ""));
  const shipments = [...new Map((shipped ?? []).flatMap((s) => (s.shipments ? [[s.shipments.id, s.shipments]] : []))).values()];
  const issued = lines[0].po_status === "issued";
  const receivable = (service: boolean) => issued && lines.some((l) => SERVICE.includes(l.tracking_type ?? "") === service && Number(l.quantity_receivable) > 0);

  return (
    <Section title="Shipping & receiving" count={lines.length}>
      <div className="grid gap-5 text-sm">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">#</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Ordered</TableHead>
                <TableHead className="text-right">Shipped</TableHead>
                <TableHead className="text-right">Awaiting inspection</TableHead>
                <TableHead className="text-right">Accepted</TableHead>
                <TableHead className="text-right">Rejected</TableHead>
                <TableHead className="text-right">Open</TableHead>
                <TableHead>State</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lines.map((l) => (
                <TableRow key={l.purchase_order_item_id}>
                  <TableCell className="tabular text-muted-foreground">{l.line_no}</TableCell>
                  <TableCell className="whitespace-normal">{l.description}</TableCell>
                  <TableCell className="tabular text-right">{formatQuantity(l.quantity_ordered)} {l.unit_code}</TableCell>
                  <TableCell className="tabular text-right">{formatQuantity(l.quantity_shipped)}</TableCell>
                  <TableCell className="tabular text-right">{formatQuantity(l.quantity_pending_inspection)}</TableCell>
                  <TableCell className="tabular text-right">{formatQuantity(l.quantity_accepted)}</TableCell>
                  <TableCell className="tabular text-right">{formatQuantity(l.quantity_rejected)}</TableCell>
                  <TableCell className="tabular text-right font-medium">{formatQuantity(l.quantity_open)}</TableCell>
                  <TableCell>{l.received_state && <Status map={RECEIVED_STATE} value={l.received_state} />}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <h3 className="mb-1.5 text-xs font-medium text-muted-foreground">Shipments</h3>
            {!shipments.length ? <p className="text-muted-foreground">None recorded.</p> : (
              <ul className="grid gap-1">
                {shipments.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2">
                    <Link href={`/shipments/${s.id}`} className="text-primary hover:underline">{s.shipment_number}</Link>
                    <span className="flex items-center gap-2 text-xs text-muted-foreground">
                      {s.eta && <span className="tabular">ETA {formatDate(s.eta)}</span>}
                      <Status map={SHIPMENT_STATUS} value={s.status} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h3 className="mb-1.5 text-xs font-medium text-muted-foreground">Receipts</h3>
            {!receipts?.length ? <p className="text-muted-foreground">Nothing received yet.</p> : (
              <ul className="grid gap-1">
                {receipts.map((g) => (
                  <li key={g.id} className="flex items-center justify-between gap-2">
                    <span>
                      <Link href={`/receiving/${g.id}`} className="text-primary hover:underline">{g.receipt_number}</Link>{" "}
                      <span className="text-xs text-muted-foreground">{formatDateTime(g.received_at)}</span>
                    </span>
                    <Status map={RECEIPT_STATUS} value={g.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {receivable(false) && hasAnyRole(user.roles, CAN.receiveGoods) && (
            <Link href={`/receiving/new?po=${poId}`} className={buttonVariants({ variant: "outline" })}><ACTION_ICONS.receive />Record arrival</Link>
          )}
          {receivable(true) && hasAnyRole(user.roles, CAN.acceptServices) && (
            <Link href={`/receiving/new?po=${poId}&type=service`} className={buttonVariants({ variant: "outline" })}>Accept services</Link>
          )}
        </div>
      </div>
    </Section>
  );
}
