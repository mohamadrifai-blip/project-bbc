import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { Code } from "@/components/code";
import { Country } from "@/components/country";
import { EditDialog } from "@/components/edit-dialog";
import { Facts, Section } from "@/components/section";
import { ActiveBadge } from "@/components/status-badge";
import { AuditHistory } from "@/components/audit-history";
import { PageHeader } from "@/components/page-header";
import { Checkbox } from "@/components/ui/checkbox";
import { requireRole } from "@/lib/auth/current-user";
import { createClient } from "@/lib/supabase/server";
import { updateCompany } from "../actions";
import { CompanyFields } from "../company-fields";

export default async function EditCompanyPage({ params }: PageProps<"/settings/companies/[id]">) {
  await requireRole(["admin"]);
  const { id } = await params;
  const supabase = await createClient();
  const { data: company } = await supabase.from("companies").select("*").eq("id", id).maybeSingle();
  if (!company) notFound();

  return (
    <>
      <BackLink href="/settings/companies">Companies</BackLink>
      <PageHeader title={company.code} description="The code is permanent and a company is never deleted. Deactivate it to stop it being chosen on new records; existing records keep it." />
      <div className="grid gap-6 xl:grid-cols-[28rem_1fr]">
        <Section
          title="Details"
          className="self-start"
          aside={
            <EditDialog title="Edit company" action={updateCompany}>
              <input type="hidden" name="id" value={company.id} />
              <CompanyFields value={company} />
              <label className="flex items-center gap-2 text-sm">
                <Checkbox name="is_active" defaultChecked={company.is_active} />
                Active (can be chosen on new records)
              </label>
            </EditDialog>
          }
        >
          <Facts
            items={[
              { label: "Status", value: <ActiveBadge active={company.is_active} /> },
              { label: "Legal name", value: company.legal_name },
              { label: "Country", value: <Country code={company.country_code} /> },
              { label: "Tax ID", value: company.tax_id && <Code>{company.tax_id}</Code> },
              { label: "Address", value: company.address },
            ]}
          />
        </Section>
        <AuditHistory tables={["companies"]} recordId={company.id} />
      </div>
    </>
  );
}
