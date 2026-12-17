import { Info } from "lucide-react";
import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { Code } from "@/components/code";
import { EmptyState } from "@/components/empty-state";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PageHeader } from "@/components/page-header";
import { Status } from "@/components/status";
import { StatusBadge } from "@/components/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { formatDate, formatMoney, formatQuantity } from "@/lib/format";
import { DEPARTMENTS, labelOf, REVIEW_STATUS, VENDOR_STATUS } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Compare quotations" };

/**
 * Active quotations side by side, per requirement item. Each column stays in its own currency
 * and nothing is chosen automatically: the choice is made on the purchase request (M4).
 */
export default async function ComparePage({ params }: PageProps<"/requirements/[id]/compare">) {
  const user = await requireRole(["procurement", "approver", "admin"]);
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: r }, { data: quotes }, { data: reviews }] = await Promise.all([
    supabase
      .from("requirements")
      .select("id, requirement_code, title, requirement_items(id, line_no, description, quantity, is_cancelled, units(code))")
      .eq("id", id)
      .order("line_no", { referencedTable: "requirement_items" })
      .maybeSingle(),
    supabase
      .from("quotations")
      .select("*, vendors(name, status), quotation_items(id, line_no, requirement_item_id, description, quantity, unit_price, discount_amount, line_total, units(code))")
      .eq("requirement_id", id)
      .eq("status", "active")
      .order("created_at")
      .order("line_no", { referencedTable: "quotation_items" }),
    supabase.from("technical_reviews").select("quotation_id, department, status, created_at").eq("requirement_id", id).order("created_at"),
  ]);
  if (!r) notFound();
  const quotations = quotes ?? [];
  const { data: totals } = await supabase
    .from("quotation_totals")
    .select("*")
    .in("quotation_id", quotations.map((q) => q.id));
  const totalOf = new Map((totals ?? []).map((t) => [t.quotation_id, t]));
  const currencies = new Set(quotations.map((q) => q.currency_code));
  const items = r.requirement_items.filter((i) => !i.is_cancelled);

  // "Lowest" is decided within one currency only; amounts in different currencies are never compared.
  const lowestOf = (values: { id: string; currency: string; amount: number }[]) => {
    const best = new Map<string, number>();
    for (const v of values) if (!best.has(v.currency) || v.amount < best.get(v.currency)!) best.set(v.currency, v.amount);
    const counts = new Map<string, number>();
    for (const v of values) counts.set(v.currency, (counts.get(v.currency) ?? 0) + 1);
    // Only meaningful when at least two quotations in that currency compete.
    return new Set(values.filter((v) => (counts.get(v.currency) ?? 0) > 1 && v.amount === best.get(v.currency)).map((v) => v.id));
  };
  const lowestTotal = lowestOf(quotations.flatMap((q) => {
    const t = totalOf.get(q.id)?.total;
    return t === null || t === undefined ? [] : [{ id: q.id, currency: q.currency_code, amount: Number(t) }];
  }));
  const lowestLine = (itemId: string) =>
    lowestOf(quotations.flatMap((q) => q.quotation_items
      .filter((l) => l.requirement_item_id === itemId)
      .map((l) => ({ id: l.id, currency: q.currency_code, amount: Number(l.unit_price) }))));

  // Latest review per department that covers this quotation (its own, or one for all quotations).
  const reviewsFor = (quotationId: string) =>
    DEPARTMENTS.map((d) => {
      const latest = (reviews ?? []).filter((v) => v.department === d.value && (v.quotation_id === null || v.quotation_id === quotationId)).at(-1);
      return latest ? { department: d.value, status: latest.status } : null;
    }).filter((v) => v !== null);

  return (
    <>
      <BackLink href={`/requirements/${r.id}`}><Code>{r.requirement_code}</Code> {r.title}</BackLink>
      <PageHeader
        code={r.requirement_code}
        title="Compare quotations"
        meta={`${r.title} · ${quotations.length} active ${quotations.length === 1 ? "quotation" : "quotations"}`}
        description="Active revisions only, each in its own currency. Nothing is chosen here: the choice is the purchase request you create."
      />
      {currencies.size > 1 && (
        <Alert className="mb-6 max-w-3xl">
          <Info />
          <AlertDescription>
            These quotations are in different currencies ({[...currencies].join(", ")}). Totals are not converted, so “Lowest” only compares quotations in the same currency.
          </AlertDescription>
        </Alert>
      )}
      {quotations.length === 0 ? (
        <EmptyState action={<Link href={`/requirements/${r.id}`} className="font-medium text-primary hover:underline">Back to the requirement</Link>}>
          No active quotations to compare yet.
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="sticky left-0 z-10 min-w-56 bg-background">Requirement item</TableHead>
                {quotations.map((q) => (
                  <TableHead key={q.id} className="min-w-52 align-bottom">
                    <Link href={`/quotations/${q.id}`} className="font-semibold text-primary hover:underline">{q.vendors?.name}</Link>
                    <span className="block font-normal normal-case">{q.currency_code} · rev. {q.revision_number}</span>
                    {user.roles.includes("procurement") && (
                      <Link href={`/quotations/${q.id}/purchase-request`} className="block font-normal normal-case text-primary hover:underline">Create purchase request</Link>
                    )}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((i) => (
                <TableRow key={i.id}>
                  <TableCell className="sticky left-0 z-10 whitespace-normal bg-background align-top">
                    <span className="tabular text-muted-foreground">{i.line_no}.</span> <span className="font-medium">{i.description}</span>
                    <span className="block text-xs text-muted-foreground">{formatQuantity(i.quantity)} {i.units?.code}</span>
                  </TableCell>
                  {quotations.map((q) => {
                    const matched = q.quotation_items.filter((l) => l.requirement_item_id === i.id);
                    const lowest = lowestLine(i.id);
                    return (
                      <TableCell key={q.id} className="whitespace-normal align-top">
                        {matched.length === 0 ? (
                          <span className="text-muted-foreground">Not quoted</span>
                        ) : (
                          matched.map((l) => (
                            <div key={l.id} className="grid gap-0.5">
                              <span className="tabular font-medium">
                                {formatMoney(l.line_total)}
                                {lowest.has(l.id) && <Lowest />}
                              </span>
                              <span className="tabular text-xs text-muted-foreground">
                                {formatQuantity(l.quantity)} {l.units?.code} × {formatMoney(l.unit_price)}
                                {Number(l.discount_amount) > 0 && ` − ${formatMoney(l.discount_amount)}`}
                              </span>
                              {Number(l.quantity) !== Number(i.quantity) && <StatusBadge tone="warning" className="justify-self-start">Quantity differs</StatusBadge>}
                              {l.description !== i.description && <span className="text-xs">{l.description}</span>}
                            </div>
                          ))
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
              <TableRow>
                <TableCell className="sticky left-0 z-10 bg-background align-top font-medium">Extra or alternative lines</TableCell>
                {quotations.map((q) => {
                  const extras = q.quotation_items.filter((l) => !l.requirement_item_id);
                  return (
                    <TableCell key={q.id} className="whitespace-normal align-top text-sm">
                      {extras.length === 0 ? <span className="text-muted-foreground">None</span> : extras.map((l) => (
                        <div key={l.id}>{l.description} <span className="tabular text-muted-foreground">{formatMoney(l.line_total)}</span></div>
                      ))}
                    </TableCell>
                  );
                })}
              </TableRow>
              <Summary first label="Lines" quotations={quotations} render={(q) => formatMoney(totalOf.get(q.id)?.subtotal)} />
              <Summary label="Discount, tax, shipping, other" quotations={quotations} render={(q) => {
                const parts = [
                  ["Discount", q.discount_amount, "−"],
                  ["Tax", q.tax_amount, "+"],
                  ["Shipping", q.shipping_amount, "+"],
                  ["Other", q.other_costs, "+"],
                ].filter(([, v]) => Number(v) > 0) as [string, number, string][];
                return parts.length === 0 ? <span className="text-muted-foreground">None</span> : (
                  <span className="grid gap-0.5 text-xs">
                    {parts.map(([label, v, sign]) => <span key={label}>{label} {sign} {formatMoney(v)}</span>)}
                  </span>
                );
              }} />
              <Summary label="Total" strong quotations={quotations} render={(q) => (
                <>
                  {formatMoney(totalOf.get(q.id)?.total, q.currency_code)}
                  {lowestTotal.has(q.id) && <Lowest />}
                  {totalOf.get(q.id)?.total_mismatch && <span className="block text-xs font-normal text-tone-warning-fg">Printed: {formatMoney(q.stated_total_amount)}</span>}
                </>
              )} />
              <Summary label="Valid until" quotations={quotations} render={(q) => (
                <>{formatDate(q.valid_until)} {totalOf.get(q.id)?.is_expired && <StatusBadge tone="warning">Expired</StatusBadge>}</>
              )} />
              <Summary label="Lead time" quotations={quotations} render={(q) => q.delivery_lead_time ?? (q.lead_time_days === null ? "—" : `${q.lead_time_days} days`)} />
              <Summary label="Incoterm" quotations={quotations} render={(q) => (q.incoterm ? `${q.incoterm} ${q.incoterm_place ?? ""}` : "—")} />
              <Summary label="Payment terms" quotations={quotations} render={(q) => q.payment_terms ?? "—"} />
              <Summary label="Warranty" quotations={quotations} render={(q) => q.warranty_terms ?? "—"} />
              <Summary label="Technical review" quotations={quotations} render={(q) => {
                const rs = reviewsFor(q.id);
                return rs.length === 0 ? <span className="text-muted-foreground">Not requested</span> : (
                  <div className="grid gap-1">
                    {rs.map((v) => <span key={v.department}>{labelOf(DEPARTMENTS, v.department)}: <Status map={REVIEW_STATUS} value={v.status} /></span>)}
                  </div>
                );
              }} />
              <Summary label="Vendor status" quotations={quotations} render={(q) => <Status map={VENDOR_STATUS} value={q.vendors?.status ?? ""} />} />
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}

/** A marker in words, never colour alone (design system §1.6). */
function Lowest() {
  return <span className="ml-2 rounded-sm bg-tone-success-bg px-1.5 py-0.5 align-middle text-[11px] font-medium text-tone-success-fg">Lowest</span>;
}

function Summary<Q extends { id: string }>({
  label,
  quotations,
  render,
  strong,
  first,
}: {
  label: string;
  quotations: Q[];
  render: (q: Q) => React.ReactNode;
  strong?: boolean;
  first?: boolean;
}) {
  const rule = first ? "border-t-2 border-t-foreground/15" : strong ? "border-t-[3px] border-double border-t-foreground/40" : "";
  return (
    <TableRow className={rule}>
      <TableCell className="sticky left-0 z-10 bg-background align-top text-muted-foreground">{label}</TableCell>
      {quotations.map((q) => (
        <TableCell key={q.id} className={`whitespace-normal align-top tabular ${strong ? "text-base font-semibold" : ""}`}>{render(q)}</TableCell>
      ))}
    </TableRow>
  );
}
