import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Code } from "@/components/code";
import { SelectField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { formatQuantity, todayJakarta } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { createQuotation } from "@/app/(app)/quotations/actions";
import { QuotationFields, rfqOptions } from "@/app/(app)/quotations/quotation-fields";

export const metadata = { title: "Record quotation · Procurement Hub" };

/** Entry starts from the requirement's items (IMPROVED_IA): tick what the vendor quoted and type the prices. */
export default async function NewQuotationPage({ params, searchParams }: PageProps<"/requirements/[id]/quotations/new">) {
  await requireRole(["procurement"]);
  const { id } = await params;
  const { vendor } = await searchParams;
  const supabase = await createClient();
  const [{ data: r }, { data: vendors }, { data: currencies }, { data: rfqs }] = await Promise.all([
    supabase
      .from("requirements")
      .select("id, requirement_code, title, status, requirement_items(id, line_no, description, specifications, quantity, category_id, unit_id, is_cancelled, units(code))")
      .eq("id", id)
      .order("line_no", { referencedTable: "requirement_items" })
      .maybeSingle(),
    supabase.from("vendors").select("id, vendor_code, name, default_currency_code").neq("status", "blocked").order("name"),
    supabase.from("currencies").select("code").eq("is_active", true).order("code"),
    supabase.from("rfqs").select("id, rfq_number, vendors(name)").eq("requirement_id", id).in("status", ["sent", "responded"]),
  ]);
  if (!r) notFound();
  if (r.status !== "in_progress") {
    return (
      <>
        <PageHeader title="Record quotation" />
        <p className="text-sm text-muted-foreground">Quotations can be recorded once Procurement has accepted the requirement.</p>
      </>
    );
  }
  const items = r.requirement_items.filter((i) => !i.is_cancelled);

  return (
    <>
      <Link href={`/requirements/${r.id}`} className="text-sm text-muted-foreground hover:underline">← <Code>{r.requirement_code}</Code> {r.title}</Link>
      <PageHeader title="Record quotation" description="Type it as the vendor wrote it, in the vendor's currency. Lines the vendor added beyond the requirement can be added after saving." />
      <ActionForm action={createQuotation.bind(null, r.id)} submitLabel="Save quotation" className="grid gap-6">
        <Card>
          <CardHeader><CardTitle>Quotation</CardTitle></CardHeader>
          <CardContent className="grid gap-4">
            <SelectField
              label="Vendor"
              name="vendor_id"
              defaultValue={typeof vendor === "string" ? vendor : ""}
              options={(vendors ?? []).map((v) => ({ value: v.id, label: `${v.name} (${v.vendor_code})` }))}
              placeholder="Choose"
              required
              className="max-w-md"
            />
            <QuotationFields currencies={(currencies ?? []).map((c) => c.code)} rfqs={rfqOptions(rfqs ?? [])} today={todayJakarta()} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Items quoted</CardTitle></CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10"><span className="sr-only">Quoted</span></TableHead>
                    <TableHead>Requirement item</TableHead>
                    <TableHead>Vendor&apos;s description</TableHead>
                    <TableHead className="w-28">Quantity</TableHead>
                    <TableHead className="w-36">Unit price</TableHead>
                    <TableHead className="w-32">Line discount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((i) => (
                    <TableRow key={i.id}>
                      <TableCell>
                        <Checkbox name="include" value={i.id} defaultChecked aria-label={`Quoted: ${i.description}`} />
                        <input type="hidden" name={`${i.id}.category_id`} value={i.category_id} />
                        <input type="hidden" name={`${i.id}.unit_id`} value={i.unit_id} />
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        <span className="tabular text-muted-foreground">{i.line_no}.</span> {i.description}
                        <span className="block text-xs text-muted-foreground">{formatQuantity(i.quantity)} {i.units?.code}</span>
                      </TableCell>
                      <TableCell><Input name={`${i.id}.description`} defaultValue={i.description} aria-label={`Vendor's description for ${i.description}`} /></TableCell>
                      <TableCell><Input name={`${i.id}.quantity`} type="number" min="0.001" step="any" defaultValue={i.quantity} aria-label={`Quantity for ${i.description}`} /></TableCell>
                      <TableCell><Input name={`${i.id}.unit_price`} type="number" min={0} step="0.01" aria-label={`Unit price for ${i.description}`} /></TableCell>
                      <TableCell><Input name={`${i.id}.discount_amount`} type="number" min={0} step="0.01" defaultValue={0} aria-label={`Discount for ${i.description}`} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Untick items the vendor did not quote.</p>
          </CardContent>
        </Card>
      </ActionForm>
    </>
  );
}
