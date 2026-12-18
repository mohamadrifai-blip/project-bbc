import { EmptyRow } from "@/components/empty-state";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Country } from "@/components/country";
import { PageHeader } from "@/components/page-header";
import { Code } from "@/components/code";
import { ActiveBadge } from "@/components/status-badge";
import { Section } from "@/components/section";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { createClient } from "@/lib/supabase/server";
import { createCompany } from "./actions";
import { CompanyFields } from "./company-fields";

export const metadata = { title: "Companies" };

export default async function CompaniesPage() {
  await requireRole(["admin"]);
  const supabase = await createClient();
  const { data: companies } = await supabase.from("companies").select("id, code, legal_name, country_code, tax_id, is_active").order("code");

  return (
    <>
      <PageHeader title="Companies" description="The group companies that buy, pay and import. Purchase requests, POs, invoices and payments record one of these. Codes never change and companies are deactivated, not deleted." />
      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="self-start overflow-hidden rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Legal name</TableHead>
                <TableHead>Country</TableHead>
                <TableHead>Tax ID</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!companies?.length && (
                <EmptyRow colSpan={5}>No companies yet. Add the first one.</EmptyRow>
              )}
              {(companies ?? []).map((c) => (
                <TableRow key={c.id}>
                  <TableCell><Link href={`/settings/companies/${c.id}`} className="font-medium text-primary hover:underline"><Code>{c.code}</Code></Link></TableCell>
                  <TableCell>{c.legal_name}</TableCell>
                  <TableCell><Country code={c.country_code} /></TableCell>
                  <TableCell>{c.tax_id ? <Code>{c.tax_id}</Code> : "—"}</TableCell>
                  <TableCell><ActiveBadge active={c.is_active} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <Section title="Add a company" className="self-start">
            <ActionForm action={createCompany} submitLabel="Add company" resetOnSuccess>
              <div className="grid gap-2">
                <Label htmlFor="code">Code</Label>
                <Input id="code" name="code" required maxLength={12} placeholder="SSS" className="uppercase" />
              </div>
              <CompanyFields />
            </ActionForm>
          </Section>
      </div>
    </>
  );
}
