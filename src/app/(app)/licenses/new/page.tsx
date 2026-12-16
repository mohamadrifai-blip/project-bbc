import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/current-user";
import { CAN } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { createLicense } from "../actions";
import { LicenseFields, licenseOptions } from "../license-fields";

export const metadata = { title: "New license · Procurement Hub" };

export default async function NewLicensePage() {
  await requireRole(CAN.manageLicenses);
  const options = await licenseOptions(await createClient());
  return (
    <>
      <Link href="/licenses" className="text-sm text-muted-foreground hover:underline">← Licenses</Link>
      <PageHeader title="New license" description="For a product tracked as a license. A perpetual license has no expiry date; any other type needs one." />
      <Card className="max-w-4xl">
        <CardContent>
          {!options.products.length && (
            <p className="mb-4 text-sm text-muted-foreground">
              No license products yet. Add one under <Link href="/products" className="text-primary hover:underline">Products</Link> with tracking type License.
            </p>
          )}
          <ActionForm action={createLicense} submitLabel="Create license">
            <LicenseFields {...options} />
          </ActionForm>
        </CardContent>
      </Card>
    </>
  );
}
