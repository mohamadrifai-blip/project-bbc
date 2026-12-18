import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { requireRole } from "@/lib/auth/current-user";
import { CAN } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { createVendor } from "../actions";
import { CategoryChecks, VendorContactFields, VendorIdentityFields, VendorNotesField, VendorTermsFields } from "../vendor-fields";

export const metadata = { title: "New vendor" };

const fieldGrid = "grid items-start gap-4 sm:grid-cols-2";

export default async function NewVendorPage() {
  await requireRole(CAN.manageVendors);
  const supabase = await createClient();
  const [{ data: currencies }, { data: categories }] = await Promise.all([
    supabase.from("currencies").select("code").eq("is_active", true).order("code"),
    supabase.from("categories").select("id, name").eq("is_active", true).order("name"),
  ]);

  return (
    <>
      <BackLink href="/vendors">Vendors</BackLink>
      <PageHeader title="New vendor" description="Before saving, similar names are checked so the same vendor is not added twice." />
      <ActionForm
        action={createVendor}
        submitLabel="Create vendor"
        className="grid max-w-3xl gap-10"
        extraActions={<Button asChild variant="outline"><Link href="/vendors">Cancel</Link></Button>}
      >
        <Section title="Identity">
          <div className={fieldGrid}>
            <Field label="Vendor code" name="vendor_code" required maxLength={20} placeholder="ACME" inputClassName="uppercase" />
            <VendorIdentityFields />
          </div>
        </Section>
        <Section title="Contact and location">
          <div className={fieldGrid}>
            <VendorContactFields />
          </div>
        </Section>
        <Section title="Commercial terms">
          <div className={fieldGrid}>
            <VendorTermsFields currencies={(currencies ?? []).map((c) => c.code)} />
          </div>
        </Section>
        <Section title="Categories supplied">
          <CategoryChecks categories={categories ?? []} hideLabel />
        </Section>
        <Section title="Additional information">
          <div className={fieldGrid}>
            <VendorNotesField />
          </div>
        </Section>
        <label className="flex items-center gap-2 border-t pt-6 text-sm">
          <Checkbox name="confirm_new" /> This is a new vendor, even if a similar name exists
        </label>
      </ActionForm>
    </>
  );
}
