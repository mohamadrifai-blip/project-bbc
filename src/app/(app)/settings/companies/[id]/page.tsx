import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AuditHistory } from "@/components/audit-history";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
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
      <Link href="/settings/companies" className="text-sm text-muted-foreground hover:underline">← Companies</Link>
      <PageHeader title={company.code} description="The code cannot change once records use it." />
      <div className="grid gap-6 xl:grid-cols-[28rem_1fr]">
        <Card className="self-start">
          <CardContent className="pt-6">
            <ActionForm action={updateCompany} submitLabel="Save changes">
              <input type="hidden" name="id" value={company.id} />
              <CompanyFields value={company} />
              <label className="flex items-center gap-2 text-sm">
                <Checkbox name="is_active" defaultChecked={company.is_active} />
                Active (can be chosen on new records)
              </label>
            </ActionForm>
          </CardContent>
        </Card>
        <AuditHistory tables={["companies"]} recordId={company.id} />
      </div>
    </>
  );
}
