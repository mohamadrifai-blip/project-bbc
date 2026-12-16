import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AuditHistory } from "@/components/audit-history";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { requireRole } from "@/lib/auth/current-user";
import { CAN } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { updateProduct } from "../actions";
import { ProductFields } from "../product-fields";

export default async function ProductPage({ params }: PageProps<"/products/[id]">) {
  await requireRole(CAN.manageProducts);
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: product }, { data: categories }, { data: units }] = await Promise.all([
    supabase.from("products").select("*").eq("id", id).maybeSingle(),
    supabase.from("categories").select("id, name").order("name"),
    supabase.from("units").select("id, code, name").order("code"),
  ]);
  if (!product) notFound();

  return (
    <>
      <Link href="/products" className="text-sm text-muted-foreground hover:underline">← Products</Link>
      <PageHeader title={product.name} />
      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        <Card className="self-start">
          <CardContent className="pt-6">
            <ActionForm action={updateProduct} submitLabel="Save changes">
              <input type="hidden" name="id" value={product.id} />
              <ProductFields
                value={product}
                categories={(categories ?? []).map((c) => ({ value: c.id, label: c.name }))}
                units={(units ?? []).map((u) => ({ value: u.id, label: `${u.code} · ${u.name}` }))}
              />
              <label className="flex items-center gap-2 text-sm"><Checkbox name="is_active" defaultChecked={product.is_active} /> Active (can be chosen on new requirements)</label>
            </ActionForm>
          </CardContent>
        </Card>
        <AuditHistory tables={["products"]} recordId={product.id} />
      </div>
    </>
  );
}
