import { ACTION_ICONS } from "@/components/icons";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { SelectField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Section } from "@/components/section";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { formatMoney, formatQuantity } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { createPurchaseRequest } from "@/app/(app)/purchase-requests/actions";

export const metadata = { title: "New purchase request" };

/** One PR = one vendor = one quotation (D-07). Untick lines or lower quantities for a split award. */
export default async function NewPurchaseRequestPage({ params }: PageProps<"/quotations/[id]/purchase-request">) {
  await requireRole(["procurement"]);
  const { id } = await params;
  const supabase = await createClient();
  const { data: q } = await supabase
    .from("quotations")
    .select("id, status, currency_code, requirement_id, vendors(name), requirements(requirement_code, title, status), quotation_items(id, line_no, description, quantity, unit_price, discount_amount, line_total, requirement_item_id, units(code))")
    .eq("id", id)
    .order("line_no", { referencedTable: "quotation_items" })
    .maybeSingle();
  if (!q) notFound();
  const [{ data: companies }, { data: onOtherPrs }] = await Promise.all([
    supabase.from("companies").select("id, code, legal_name").eq("is_active", true).order("code"),
    supabase
      .from("purchase_request_items")
      .select("requirement_item_id, quantity, purchase_requests!inner(status, requirement_id)")
      .eq("purchase_requests.requirement_id", q.requirement_id)
      .neq("purchase_requests.status", "cancelled"),
  ]);
  const alreadyRequested = new Map<string, number>();
  for (const l of onOtherPrs ?? []) {
    if (l.requirement_item_id) alreadyRequested.set(l.requirement_item_id, (alreadyRequested.get(l.requirement_item_id) ?? 0) + Number(l.quantity));
  }
  const blocked = q.status !== "active" || q.requirements?.status !== "in_progress";

  return (
    <>
      <BackLink href={`/quotations/${q.id}`}>{q.vendors?.name} quotation</BackLink>
      <PageHeader
        code={q.requirements?.requirement_code}
        title="New purchase request"
        meta={`${q.requirements?.title} · ${q.vendors?.name} · ${q.currency_code}`}
        description="Choose the lines and quantities to buy from this quotation. Prices come from the quotation and can't be changed here."
      />
      {blocked ? (
        <p className="text-sm text-muted-foreground">A purchase request needs the active quotation of a requirement in progress.</p>
      ) : (
        <ActionForm action={createPurchaseRequest.bind(null, q.id)} submitLabel="Create draft" submitIcon={<ACTION_ICONS.purchaseRequest />} className="grid max-w-4xl gap-8">
          <Section title="1. Lines" count={q.quotation_items.length} aside="Untick a line, or lower its quantity, to buy part of the quotation">
              <div className="-mx-4 overflow-x-auto sm:mx-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10"><span className="sr-only">Include</span></TableHead>
                      <TableHead>Line</TableHead>
                      <TableHead className="text-right">Quoted</TableHead>
                      <TableHead className="text-right">Unit price</TableHead>
                      <TableHead className="w-32">Quantity</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {q.quotation_items.map((l) => {
                      const already = l.requirement_item_id ? alreadyRequested.get(l.requirement_item_id) : undefined;
                      return (
                        <TableRow key={l.id}>
                          <TableCell><Checkbox name="include" value={l.id} defaultChecked={!already} aria-label={`Include ${l.description}`} /></TableCell>
                          <TableCell className="whitespace-normal">
                            <span className="font-medium">{l.description}</span>
                            {already ? <StatusBadge tone="warning" className="ml-2">{formatQuantity(already)} already on purchase requests</StatusBadge> : null}
                            {!l.requirement_item_id && <span className="block text-xs text-muted-foreground">Extra or alternative line</span>}
                          </TableCell>
                          <TableCell className="tabular text-right">{formatQuantity(l.quantity)} {l.units?.code}</TableCell>
                          <TableCell className="tabular text-right">{formatMoney(l.unit_price)}</TableCell>
                          <TableCell><Input name={`${l.id}.quantity`} type="number" min="0.001" step="any" defaultValue={l.quantity} className="w-28 text-right" aria-label={`Quantity for ${l.description}`} /></TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <p className="text-xs text-muted-foreground">A line discount is prorated when the quantity changes. Whole-quote charges are copied and can be adjusted on the draft.</p>
          </Section>
          <Section title="2. Company">
            <SelectField
              label="Buying company"
              name="company_id"
              options={(companies ?? []).map((c) => ({ value: c.id, label: `${c.code} · ${c.legal_name}` }))}
              placeholder="Choose"
              required
              className="max-w-md"
            />
            <p className="text-xs text-muted-foreground">Creates a draft you can still edit. Nothing is sent until you submit it for signature.</p>
          </Section>
        </ActionForm>
      )}
    </>
  );
}
