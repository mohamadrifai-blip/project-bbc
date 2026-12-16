import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AuditHistory } from "@/components/audit-history";
import { Code } from "@/components/code";
import { DocumentsPanel } from "@/components/documents-panel";
import { Field, SelectField, TextAreaField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { Status } from "@/components/status";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { canReadCommercial, hasAnyRole, ROLES } from "@/lib/auth/permissions";
import { formatDate, formatDateTime, formatQuantity } from "@/lib/format";
import { PRIORITY, REQUIREMENT_STATUS } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import {
  acceptRequirement,
  addItem,
  cancelRequirement,
  completeRequirement,
  deleteDraft,
  rejectRequirement,
  removeItem,
  submitRequirement,
  updateRequirement,
} from "../actions";
import { RequirementFields } from "../requirement-fields";
import { PurchaseOrdersPanel } from "@/components/purchase-orders-panel";
import { ReviewPanel } from "./review-panel";
import { SourcingPanel } from "./sourcing-panel";

const REVIEW_POLICIES = [
  { value: "rnd", label: "R&D" },
  { value: "developer", label: "Developer" },
  { value: "both", label: "R&D and Developer" },
];

export default async function RequirementPage({ params }: PageProps<"/requirements/[id]">) {
  const user = await requireRole(ROLES);
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: r }, { data: categories }, { data: units }, { data: products }, { data: departments }, { data: buyers }] = await Promise.all([
    supabase
      .from("requirements")
      .select(
        "*, projects(id, project_code, name), departments(name), requester:profiles!requirements_requested_by_fkey(full_name), owner:profiles!requirements_procurement_owner_id_fkey(full_name), requirement_items(*, categories(name), units(code), products(name, sku))",
      )
      .eq("id", id)
      .order("line_no", { referencedTable: "requirement_items" })
      .maybeSingle(),
    supabase.from("categories").select("id, name").eq("is_active", true).order("name"),
    supabase.from("units").select("id, code, name").eq("is_active", true).order("code"),
    supabase.from("products").select("id, name, sku").eq("is_active", true).order("name"),
    supabase.from("departments").select("id, name").eq("is_active", true).order("name"),
    supabase.from("user_roles").select("user_id, profiles(full_name, is_active)").eq("role_code", "procurement"),
  ]);
  if (!r) notFound();

  const isProcurement = user.roles.includes("procurement");
  const isRequester = r.requested_by === user.id;
  const open = ["draft", "submitted"].includes(r.status);
  // Mirrors app.can_edit_requirement(); the database enforces it.
  const canEdit = (isRequester && r.status === "draft") || (isProcurement && open);
  const canCancel = (isRequester && open) || (isProcurement && (open || r.status === "in_progress"));
  const path = `/requirements/${id}`;
  const items = r.requirement_items;
  const buyerOptions = (buyers ?? [])
    .filter((b) => b.profiles?.is_active)
    .map((b) => ({ value: b.user_id, label: b.profiles?.full_name ?? "" }));

  return (
    <>
      <Link href="/requirements" className="text-sm text-muted-foreground hover:underline">← Requirements</Link>
      <PageHeader
        title={r.title}
        description={
          <>
            {r.is_internal ? "Internal" : <Link href={`/projects/${r.projects?.id}`} className="hover:underline"><Code>{r.projects?.project_code}</Code> {r.projects?.name}</Link>}
            {" · requested by "}{r.requester?.full_name}
          </>
        }
        actions={
          <div className="flex items-center gap-3">
            {r.requirement_code && <Code>{r.requirement_code}</Code>}
            <Status map={PRIORITY} value={r.priority} />
            <Status map={REQUIREMENT_STATUS} value={r.status} />
          </div>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        <div className="grid min-w-0 gap-6">
          <Card>
            <CardHeader><CardTitle>Items</CardTitle></CardHeader>
            <CardContent className="grid gap-4">
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">#</TableHead>
                      <TableHead>Item</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Quantity</TableHead>
                      <TableHead>Needed by</TableHead>
                      {canEdit && <TableHead />}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.length === 0 && (
                      <TableRow><TableCell colSpan={6} className="text-muted-foreground">No items yet. Add at least one before submitting.</TableCell></TableRow>
                    )}
                    {items.map((i) => (
                      <TableRow key={i.id}>
                        <TableCell className="tabular text-muted-foreground">{i.line_no}</TableCell>
                        <TableCell className="whitespace-normal">
                          <span className="font-medium">{i.description}</span>
                          <span className="block text-xs text-muted-foreground">
                            {[i.products && `Catalogue: ${i.products.name}`, i.preferred_brand, i.preferred_model, i.specifications].filter(Boolean).join(" · ")}
                          </span>
                        </TableCell>
                        <TableCell>{i.categories?.name}</TableCell>
                        <TableCell className="tabular text-right">{formatQuantity(i.quantity)} {i.units?.code}</TableCell>
                        <TableCell className="tabular">{formatDate(i.required_by_date ?? r.required_by_date)}</TableCell>
                        {canEdit && (
                          <TableCell className="text-right">
                            <form action={removeItem.bind(null, r.id, i.id)}>
                              <Button type="submit" variant="ghost" size="sm">Remove</Button>
                            </form>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {canEdit && (
                <details className="rounded-md border px-4 py-3" open={items.length === 0}>
                  <summary className="cursor-pointer text-sm font-medium">Add an item</summary>
                  <ActionForm action={addItem.bind(null, r.id)} submitLabel="Add item" resetOnSuccess className="mt-4 grid gap-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Description" name="description" id="item-description" required maxLength={500} className="sm:col-span-2" />
                      <SelectField label="Category" name="category_id" options={(categories ?? []).map((c) => ({ value: c.id, label: c.name }))} placeholder="Choose" required />
                      <SelectField label="From catalogue (optional)" name="product_id" options={(products ?? []).map((p) => ({ value: p.id, label: p.sku ? `${p.name} (${p.sku})` : p.name }))} placeholder="None" />
                      <Field label="Quantity" name="quantity" type="number" min="0.001" step="any" required />
                      <SelectField label="Unit" name="unit_id" options={(units ?? []).map((u) => ({ value: u.id, label: `${u.code} · ${u.name}` }))} placeholder="Choose" required />
                      <Field label="Preferred brand" name="preferred_brand" />
                      <Field label="Preferred model" name="preferred_model" />
                      <Field label="Needed by" name="required_by_date" id="item-required-by" type="date" hint="Leave empty to use the requirement's date" />
                      <TextAreaField label="Specifications" name="specifications" className="sm:col-span-2" />
                    </div>
                  </ActionForm>
                </details>
              )}
            </CardContent>
          </Card>
          {!open && r.status !== "rejected" && canReadCommercial(user.roles) && (
            <SourcingPanel requirementId={r.id} canSource={isProcurement && r.status === "in_progress"} />
          )}
          {!open && r.status !== "rejected" && hasAnyRole(user.roles, ["admin", "procurement", "rnd", "developer", "project", "approver"]) && (
            <ReviewPanel requirementId={r.id} policy={r.technical_review_policy} status={r.status} roles={user.roles} />
          )}
          {!open && r.status !== "rejected" && <PurchaseOrdersPanel requirementId={r.id} />}
          <Card>
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent>
              {canEdit ? (
                <ActionForm action={updateRequirement} submitLabel="Save changes">
                  <input type="hidden" name="id" value={r.id} />
                  <RequirementFields value={r} departments={(departments ?? []).map((d) => ({ value: d.id, label: d.name }))} />
                </ActionForm>
              ) : (
                <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                  <Detail label="Needed by" value={formatDate(r.required_by_date)} />
                  <Detail label="Department" value={r.departments?.name ?? "—"} />
                  <Detail label="Description" value={r.description ?? "—"} wide />
                  <Detail label="Justification" value={r.justification ?? "—"} wide />
                </dl>
              )}
            </CardContent>
          </Card>
          <DocumentsPanel parentType="requirement" parentId={r.id} pagePath={path} canAttach={canEdit || isProcurement} />
        </div>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader><CardTitle>Progress</CardTitle></CardHeader>
            <CardContent className="grid gap-4 text-sm">
              <dl className="grid gap-2">
                <Detail label="Submitted" value={r.submitted_at ? formatDateTime(r.submitted_at) : "Not yet"} />
                <Detail label="Procurement owner" value={r.owner?.full_name ?? "—"} />
                <Detail label="Technical review" value={REVIEW_POLICIES.find((p) => p.value === r.technical_review_policy)?.label ?? "—"} />
                {r.decision_comment && <Detail label="Reason" value={r.decision_comment} />}
              </dl>

              {canEdit && r.status === "draft" && (
                <ActionForm action={submitRequirement.bind(null, r.id)} submitLabel="Submit to Procurement" className="grid gap-2 border-t pt-4">
                  <p className="text-muted-foreground">Procurement is notified and gives it a REQ number.</p>
                </ActionForm>
              )}

              {isProcurement && r.status === "submitted" && (
                <>
                  <ActionForm action={acceptRequirement.bind(null, r.id)} submitLabel="Accept" className="grid gap-3 border-t pt-4">
                    <SelectField label="Technical review by" name="technical_review_policy" options={REVIEW_POLICIES} placeholder="Choose" required />
                    <SelectField label="Procurement owner" name="procurement_owner_id" defaultValue={user.id} options={buyerOptions} />
                  </ActionForm>
                  <ActionForm action={rejectRequirement.bind(null, r.id)} submitLabel="Reject" submitVariant="outline" className="grid gap-3 border-t pt-4">
                    <Input name="comment" placeholder="Reason for rejecting" aria-label="Reason for rejecting" required />
                  </ActionForm>
                </>
              )}

              {isProcurement && r.status === "in_progress" && (
                <ActionForm action={completeRequirement.bind(null, r.id)} submitLabel="Mark completed" submitVariant="outline" className="grid gap-2 border-t pt-4">
                  <p className="text-muted-foreground">Once purchase orders exist (Milestone 4), this happens when every item is received.</p>
                </ActionForm>
              )}

              {canCancel && (
                <details className="border-t pt-4">
                  <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Cancel this requirement</summary>
                  <ActionForm action={cancelRequirement.bind(null, r.id)} submitLabel="Cancel requirement" submitVariant="destructive" className="mt-3 grid gap-3">
                    <Input name="comment" placeholder="Reason" aria-label="Reason for cancelling" required />
                  </ActionForm>
                </details>
              )}

              {isRequester && r.status === "draft" && (
                <form action={deleteDraft.bind(null, r.id)} className="border-t pt-4">
                  <Button type="submit" variant="ghost" size="sm" className="text-tone-danger-fg">Delete draft</Button>
                </form>
              )}
            </CardContent>
          </Card>
          <AuditHistory tables={["requirements", "requirement_items"]} recordId={r.id} />
        </div>
      </div>
    </>
  );
}

function Detail({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="whitespace-pre-line">{value}</dd>
    </div>
  );
}
