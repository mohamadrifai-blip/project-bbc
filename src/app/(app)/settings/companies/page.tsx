import { EmptyRow } from "@/components/empty-state";
import Link from "next/link";
import { EditDialog } from "@/components/edit-dialog";
import { ACTION_ICONS } from "@/components/icons";
import { Country } from "@/components/country";
import { PageHeader } from "@/components/page-header";
import { Code } from "@/components/code";
import { Field } from "@/components/form-fields";
import { ActiveBadge } from "@/components/status-badge";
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
      <PageHeader
        title="Companies"
        description="The group companies that buy, pay and import. Purchase requests, POs, invoices and payments record one of these. Codes never change and companies are deactivated, not deleted."
        actions={
          <EditDialog title="Add a company" label="Add company" submitLabel="Add company" icon={<ACTION_ICONS.create />} action={createCompany} resetOnSuccess>
            <CompanyFields>
              <Field label="Code" name="code" required maxLength={12} placeholder="SSS" inputClassName="uppercase" />
            </CompanyFields>
          </EditDialog>
        }
      />
      <div className="overflow-hidden rounded-lg border">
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
    </>
  );
}
