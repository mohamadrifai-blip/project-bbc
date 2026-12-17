import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AuditHistory } from "@/components/audit-history";
import { PhotosPanel } from "@/components/photos-panel";
import { PageHeader } from "@/components/page-header";
import { Checkbox } from "@/components/ui/checkbox";
import { requireRole } from "@/lib/auth/current-user";
import { CAN } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { updateProduct } from "../actions";
import { ProductFields } from "../product-fields";

/** The record's own name in the browser tab (audit #15); RLS decides whether it is found. */
export async function generateMetadata({ params }: PageProps<"/products/[id]">): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("products").select("name").eq("id", id).maybeSingle();
  return { title: data ? data.name : "Product" };
}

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
      <BackLink href="/products">Products</BackLink>
      <PageHeader title={product.name} />
      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 max-w-3xl content-start gap-10">
            <ActionForm action={updateProduct} submitLabel="Save changes">
              <input type="hidden" name="id" value={product.id} />
              <ProductFields
                value={product}
                categories={(categories ?? []).map((c) => ({ value: c.id, label: c.name }))}
                units={(units ?? []).map((u) => ({ value: u.id, label: `${u.code} · ${u.name}` }))}
              />
              <label className="flex items-center gap-2 text-sm"><Checkbox name="is_active" defaultChecked={product.is_active} /> Active (can be chosen on new requirements)</label>
            </ActionForm>
            <PhotosPanel parentType="product" parentId={product.id} pagePath={`/products/${product.id}`} canAttach />
          </div>
        <AuditHistory tables={["products"]} recordId={product.id} />
      </div>
    </>
  );
}
