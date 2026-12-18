import type { Metadata } from "next";
import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { Code } from "@/components/code";
import { EditDialog } from "@/components/edit-dialog";
import { Facts, Section } from "@/components/section";
import { ActiveBadge } from "@/components/status-badge";
import { AuditHistory } from "@/components/audit-history";
import { PhotosPanel } from "@/components/photos-panel";
import { PageHeader } from "@/components/page-header";
import { Checkbox } from "@/components/ui/checkbox";
import { requireRole } from "@/lib/auth/current-user";
import { CAN } from "@/lib/auth/permissions";
import { formatQuantity } from "@/lib/format";
import { labelOf, TRACKING_TYPES } from "@/lib/status";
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
  const [{ data: product }, { data: categories }, { data: units }, { data: offers }] = await Promise.all([
    supabase.from("products").select("*").eq("id", id).maybeSingle(),
    supabase.from("categories").select("id, name").order("name"),
    supabase.from("units").select("id, code, name").order("code"),
    supabase.from("vendor_products").select("id, vendor_part_number, notes, is_active, vendors(id, name, vendor_code)").eq("product_id", id),
  ]);
  if (!product) notFound();
  const unit = units?.find((u) => u.id === product.unit_id);

  return (
    <>
      <BackLink href="/products">Products</BackLink>
      <PageHeader title={product.name} />
      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 max-w-3xl content-start gap-10">
            <Section
              title="Details"
              aside={
                <EditDialog title="Edit product" action={updateProduct}>
                  <input type="hidden" name="id" value={product.id} />
                  <ProductFields
                    value={product}
                    categories={(categories ?? []).map((c) => ({ value: c.id, label: c.name }))}
                    units={(units ?? []).map((u) => ({ value: u.id, label: `${u.code} · ${u.name}` }))}
                  />
                  <label className="flex items-center gap-2 text-sm"><Checkbox name="is_active" defaultChecked={product.is_active} /> Active (can be chosen on new requirements)</label>
                </EditDialog>
              }
            >
              <Facts
                items={[
                  { label: "Status", value: <ActiveBadge active={product.is_active} /> },
                  { label: "Category", value: categories?.find((c) => c.id === product.category_id)?.name },
                  { label: "Tracking", value: labelOf(TRACKING_TYPES, product.tracking_type) },
                  { label: "Stock unit", value: unit && `${unit.code} · ${unit.name}` },
                  { label: "SKU", value: product.sku && <Code>{product.sku}</Code> },
                  { label: "Brand", value: product.brand },
                  { label: "Model", value: product.model },
                  { label: "Part number", value: product.part_number && <Code>{product.part_number}</Code> },
                  { label: "Minimum stock", value: product.minimum_stock === null ? null : formatQuantity(product.minimum_stock) },
                  { label: "Description", value: product.description },
                ]}
              />
            </Section>
            <Section title="Offered by" count={offers?.length ?? 0}>
              {!offers?.length ? (
                <p className="text-sm text-muted-foreground">No vendor lists this product yet. Add it from a vendor&rsquo;s page under Products offered.</p>
              ) : (
                <ul className="divide-y border-y text-sm">
                  {offers.map((o) => (
                    <li key={o.id} className="py-2.5">
                      <Link href={`/vendors/${o.vendors?.id}`} className="font-medium text-primary hover:underline">{o.vendors?.name}</Link>
                      <span className="text-muted-foreground"> · <Code>{o.vendors?.vendor_code}</Code>{o.vendor_part_number && <> · Vendor part no. <Code>{o.vendor_part_number}</Code></>}{o.notes && <> · {o.notes}</>}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
            <PhotosPanel parentType="product" parentId={product.id} pagePath={`/products/${product.id}`} canAttach />
          </div>
        <AuditHistory tables={["products"]} recordId={product.id} />
      </div>
    </>
  );
}
