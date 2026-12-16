import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { requireRole } from "@/lib/auth/current-user";
import { CAN } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { createVendor } from "../actions";
import { VendorFields } from "../vendor-fields";

export const metadata = { title: "New vendor · Procurement Hub" };

export default async function NewVendorPage() {
  await requireRole(CAN.manageVendors);
  const supabase = await createClient();
  const { data: currencies } = await supabase.from("currencies").select("code").eq("is_active", true).order("code");

  return (
    <>
      <Link href="/vendors" className="text-sm text-muted-foreground hover:underline">← Vendors</Link>
      <PageHeader title="New vendor" description="Before saving, similar names are checked so the same vendor is not added twice." />
      <Card className="max-w-3xl">
        <CardContent className="pt-6">
          <ActionForm action={createVendor} submitLabel="Create vendor">
            <Field label="Vendor code" name="vendor_code" required maxLength={20} placeholder="ACME" className="max-w-48 uppercase" />
            <VendorFields currencies={(currencies ?? []).map((c) => c.code)} />
            <label className="flex items-center gap-2 text-sm">
              <Checkbox name="confirm_new" /> This is a new vendor, even if a similar name exists
            </label>
          </ActionForm>
        </CardContent>
      </Card>
    </>
  );
}
