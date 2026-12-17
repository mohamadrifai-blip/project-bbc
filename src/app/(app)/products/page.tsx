import Link from "next/link";
import { DocumentLink } from "@/components/document-link";
import { ActionForm } from "@/components/action-form";
import { Code } from "@/components/code";
import { compact, ilike, ListToolbar, param } from "@/components/list-toolbar";
import { EmptyListRow } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PAGE_SIZE, Pagination, pageParam } from "@/components/pagination";
import { StatusBadge } from "@/components/status-badge";
import { Section } from "@/components/section";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { CAN, hasAnyRole, ROLES } from "@/lib/auth/permissions";
import { formatQuantity } from "@/lib/format";
import { labelOf, TRACKING_TYPES } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { createProduct } from "./actions";
import { ProductFields } from "./product-fields";

export const metadata = { title: "Products" };

export default async function ProductsPage({ searchParams }: PageProps<"/products">) {
  const user = await requireRole(ROLES);
  const canEdit = hasAnyRole(user.roles, CAN.manageProducts);
  const sp = await searchParams;
  const filtered = Object.entries(sp).some(([k, v]) => k !== "page" && !!v);
  const page = pageParam(sp.page);
  const q = param(sp.q);
  const category = param(sp.category);
  const tracking = param(sp.tracking);

  const supabase = await createClient();
  let query = supabase
    .from("products")
    .select("id, sku, name, brand, model, tracking_type, minimum_stock, is_active, categories(name), units(code)", { count: "exact" })
    .order("name")
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) query = query.or(`name.ilike.${ilike(q)},sku.ilike.${ilike(q)},brand.ilike.${ilike(q)},part_number.ilike.${ilike(q)}`);
  if (category) query = query.eq("category_id", category);
  if (tracking) query = query.eq("tracking_type", tracking);
  const [{ data: products, count }, { data: categories }, { data: units }] = await Promise.all([
    query,
    supabase.from("categories").select("id, name").eq("is_active", true).order("name"),
    supabase.from("units").select("id, code, name").eq("is_active", true).order("code"),
  ]);
  const { data: photos } = products?.length
    ? await supabase
        .from("documents")
        .select("id, file_name, mime_type, product_id")
        .in("product_id", products.map((p) => p.id))
        .eq("document_type", "photo")
        .eq("status", "active")
        .order("created_at", { ascending: false })
    : { data: [] };
  // Newest photo per product.
  const photoOf = new Map((photos ?? []).toReversed().map((d) => [d.product_id, d]));
  const categoryOptions = (categories ?? []).map((c) => ({ value: c.id, label: c.name }));

  return (
    <>
      <PageHeader title="Products" description="The catalogue of items bought repeatedly. One-off items can be described directly on a requirement." />
      <ListToolbar
        q={q}
        placeholder="Name, SKU, brand or part no."
        filters={[
          { name: "category", value: category, options: categoryOptions, all: "All categories" },
          { name: "tracking", value: tracking, options: TRACKING_TYPES, all: "All tracking" },
        ]}
      />
      <div className={canEdit ? "grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]" : ""}>
        <div className="min-w-0 self-start rounded-lg border">
          <div className="overflow-x-auto">
<Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Tracking</TableHead>
                <TableHead className="text-right">Min. stock</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!products?.length && <EmptyListRow colSpan={5} noun="products" filtered={filtered} path="/products" />}
              {(products ?? []).map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                    <ProductThumb photo={photoOf.get(p.id)} />
                    <div className="min-w-0">
                    {canEdit ? <Link href={`/products/${p.id}`} className="font-medium text-primary hover:underline">{p.name}</Link> : <span className="font-medium">{p.name}</span>}
                    {!p.is_active && <StatusBadge tone="neutral" className="ml-2">Inactive</StatusBadge>}
                    <span className="block text-xs text-muted-foreground">{[p.brand, p.model].filter(Boolean).join(" ")}</span>
                    </div>
                    </div>
                  </TableCell>
                  <TableCell>{p.sku ? <Code>{p.sku}</Code> : "—"}</TableCell>
                  <TableCell>{p.categories?.name}</TableCell>
                  <TableCell>{labelOf(TRACKING_TYPES, p.tracking_type)}</TableCell>
                  <TableCell className="tabular text-right">{p.minimum_stock === null ? "—" : `${formatQuantity(p.minimum_stock)} ${p.units?.code}`}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
</div>
          <Pagination page={page} total={count ?? 0} path="/products" searchParams={compact({ q, category, tracking })} />
        </div>
        {canEdit && (
          <Section title="Add a product" className="self-start">
              <ActionForm action={createProduct} submitLabel="Add product" resetOnSuccess>
                <ProductFields categories={categoryOptions} units={(units ?? []).map((u) => ({ value: u.id, label: `${u.code} · ${u.name}` }))} />
              </ActionForm>
            </Section>
        )}
      </div>
    </>
  );
}

function ProductThumb({ photo }: { photo?: { id: string; file_name: string; mime_type: string | null } }) {
  if (!photo) return <span aria-hidden className="size-10 shrink-0 rounded-md border bg-muted" />;
  return (
    <DocumentLink id={photo.id} fileName={photo.file_name} mimeType={photo.mime_type ?? ""} className="shrink-0 overflow-hidden rounded-md border outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL behind a permission check */}
      <img src={`/documents/${photo.id}?view=1`} alt={photo.file_name} loading="lazy" className="size-10 object-cover" />
    </DocumentLink>
  );
}
