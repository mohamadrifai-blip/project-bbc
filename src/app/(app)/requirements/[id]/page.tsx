import { ACTION_ICONS } from "@/components/icons";
import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import { EmptyRow } from "@/components/empty-state";
import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AuditHistory } from "@/components/audit-history";
import { ConfirmAction, ConfirmForm } from "@/components/confirm-action";
import { NextSentence } from "@/components/next-step";
import { StageLine } from "@/components/stage-line";
import { Code } from "@/components/code";
import { DocumentsPanel } from "@/components/documents-panel";
import { Field, SelectField, TextAreaField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { Status } from "@/components/status";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/section";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { canReadCommercial, hasAnyRole, ROLES } from "@/lib/auth/permissions";
import { formatDate, formatDateTime, formatQuantity } from "@/lib/format";
import { isMine, stageOfRequirement } from "@/lib/stage";
import { loadRequirementFacts } from "@/lib/stage-data";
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

/** The record's own name in the browser tab (audit #15); RLS decides whether it is found. */
export async function generateMetadata({ params }: PageProps<"/requirements/[id]">): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("requirements").select("requirement_code, title").eq("id", id).maybeSingle();
  return { title: data ? data.requirement_code ? `${data.requirement_code} · ${data.title}` : data.title : "Requirement" };
}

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

  const facts = await loadRequirementFacts(supabase, [r], canReadCommercial(user.roles));
  const progress = stageOfRequirement(facts.get(r.id) ?? { status: r.status });
  const mine = !!progress.next && (isMine(progress.next.owner, user.roles) || (progress.next.owner === "Requester" && isRequester));

  return (
    <>
      <BackLink href="/requirements">Requirements</BackLink>
      <PageHeader
        code={r.requirement_code ?? "Draft requirement"}
        title={r.title}
        meta={
          <>
            {r.is_internal ? "Internal" : <Link href={`/projects/${r.projects?.id}`} className="hover:underline"><Code>{r.projects?.project_code}</Code> {r.projects?.name}</Link>}
            {" · requested by "}{r.requester?.full_name}
            {" · needed by "}{formatDate(r.required_by_date)}
          </>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Status map={PRIORITY} value={r.priority} />
            <Status map={REQUIREMENT_STATUS} value={r.status} />
            {canCancel && (
              <ConfirmAction
                trigger="Cancel…"
                title={`Cancel ${r.requirement_code ?? "this draft requirement"}?`}
                consequence="Work on it stops: open quotations and reviews stay in the record but nothing new can be added. The requester is told."
                confirmLabel="Cancel requirement"
                action={cancelRequirement.bind(null, r.id)}
              >
                <Input name="comment" placeholder="Reason" aria-label="Reason for cancelling" required />
              </ConfirmAction>
            )}
            {isRequester && r.status === "draft" && (
              <ConfirmForm
                trigger="Delete draft…"
                title="Delete this draft?"
                consequence="The draft and its items are removed. This cannot be undone."
                confirmLabel="Delete draft"
                action={deleteDraft.bind(null, r.id)}
              />
            )}
          </div>
        }
        stage={<StageLine stage={progress.stage} next={progress.next} variant="full" />}
        next={<NextSentence step={progress.next} mine={mine} />}
      />
      {r.decision_comment && ["rejected", "cancelled"].includes(r.status) && (
        <p className="mb-6 text-sm text-muted-foreground">Reason: {r.decision_comment}</p>
      )}
      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 content-start gap-10">
          {canEdit && r.status === "draft" && (
            <Section title="Ready to submit?">
              <ActionForm action={submitRequirement.bind(null, r.id)} submitLabel="Submit to Procurement" submitIcon={<ACTION_ICONS.submit />} className="grid gap-2 text-sm">
                <p className="text-muted-foreground">Procurement is notified and gives it a REQ number.</p>
              </ActionForm>
            </Section>
          )}

          {isProcurement && r.status === "submitted" && (
            <Section title="Accept or reject">
              <div className="grid gap-8 text-sm md:grid-cols-2">
                <ActionForm action={acceptRequirement.bind(null, r.id)} submitLabel="Accept" submitIcon={<ACTION_ICONS.accept />} className="grid content-start gap-3">
                  <SelectField label="Technical review by" name="technical_review_policy" options={REVIEW_POLICIES} placeholder="Choose" required />
                  <SelectField label="Procurement owner" name="procurement_owner_id" defaultValue={user.id} options={buyerOptions} />
                </ActionForm>
                <ActionForm action={rejectRequirement.bind(null, r.id)} submitLabel="Reject" submitIcon={<ACTION_ICONS.reject />} submitVariant="outline" className="grid content-start gap-3 border-t pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-8">
                  <Input name="comment" placeholder="Reason for rejecting" aria-label="Reason for rejecting" required />
                </ActionForm>
              </div>
            </Section>
          )}

          <Section title="Items" count={items.length}><div className="grid gap-4">
              <div className="overflow-x-auto">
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
                      <EmptyRow colSpan={6}>No items yet. Add at least one before submitting.</EmptyRow>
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
                <details className="rounded-md border px-4 py-3 open:pb-4" open={items.length === 0}>
                  <summary className="flex cursor-pointer items-center gap-1.5 text-sm font-medium"><ChevronRight className="size-4 shrink-0 text-muted-foreground" />Add an item</summary>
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
            </div></Section>
          {!open && r.status !== "rejected" && canReadCommercial(user.roles) && (
            <SourcingPanel requirementId={r.id} canSource={isProcurement && r.status === "in_progress"} />
          )}
          {!open && r.status !== "rejected" && hasAnyRole(user.roles, ["admin", "procurement", "rnd", "developer", "project", "approver"]) && (
            <ReviewPanel requirementId={r.id} policy={r.technical_review_policy} status={r.status} roles={user.roles} />
          )}
          {!open && r.status !== "rejected" && <PurchaseOrdersPanel requirementId={r.id} />}
          <Section title="Details">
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
                  <Detail label="Submitted" value={r.submitted_at ? formatDateTime(r.submitted_at) : "Not yet"} />
                  <Detail label="Procurement owner" value={r.owner?.full_name ?? "—"} />
                  <Detail label="Technical review" value={REVIEW_POLICIES.find((p) => p.value === r.technical_review_policy)?.label ?? "—"} />
                </dl>
              )}
            </Section>
          <DocumentsPanel parentType="requirement" parentId={r.id} pagePath={path} canAttach={canEdit || isProcurement} />
        </div>

        <aside className="grid min-w-0 content-start gap-10">
          {isProcurement && r.status === "in_progress" && (
            <Section title="Complete">
              <ActionForm action={completeRequirement.bind(null, r.id)} submitLabel="Mark completed" submitIcon={<ACTION_ICONS.accept />} submitVariant="outline" className="grid gap-2 text-sm">
                <p className="text-muted-foreground">When everything needed has been bought and received.</p>
              </ActionForm>
            </Section>
          )}
          <AuditHistory tables={["requirements", "requirement_items"]} recordId={r.id} />
        </aside>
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
