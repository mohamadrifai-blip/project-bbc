import { ACTION_ICONS } from "@/components/icons";
import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { ChevronRight, FileTextIcon } from "lucide-react";
import type { Metadata } from "next";
import { AuditHistory } from "@/components/audit-history";
import { ConfirmAction } from "@/components/confirm-action";
import { DecisionStamp } from "@/components/decision-stamp";
import { RuledTotals } from "@/components/money";
import { NextSentence } from "@/components/next-step";
import { EditDialog } from "@/components/edit-dialog";
import { Facts, Section } from "@/components/section";
import { StageLine } from "@/components/stage-line";
import { Code } from "@/components/code";
import { DocumentLink } from "@/components/document-link";
import { DocumentsPanel } from "@/components/documents-panel";
import { Field, SelectField, TextAreaField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { Status } from "@/components/status";
import { StatusBadge } from "@/components/status-badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireRole } from "@/lib/auth/current-user";
import { COMMERCIAL_READ_ROLES } from "@/lib/auth/permissions";
import {
  formatDate,
  formatDateTime,
  formatMoney,
  formatQuantity,
  formatStampDate,
  todayJakarta,
} from "@/lib/format";
import { isMine, stageOfPurchaseRequest } from "@/lib/stage";
import { loadPoFacts } from "@/lib/stage-data";
import { APPROVAL_DECISION, DEPARTMENTS, INCOTERMS, PO_STATUS, PR_STATUS, REVIEW_STATUS } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import {
  cancelPurchaseRequest,
  recallPurchaseRequest,
  recordRejection,
  recordSignedPo,
  revisePurchaseRequest,
  setLine,
  submitPurchaseRequest,
  updatePurchaseRequest,
} from "../actions";

/** "PR-2026-0002 · Delta Access X16G3" (audit #15). RLS decides what is readable. */
export async function generateMetadata({ params }: PageProps<"/purchase-requests/[id]">): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("purchase_requests").select("pr_number, vendors(name)").eq("id", id).maybeSingle();
  const name = data ? `${data.pr_number ?? "Draft purchase request"} · ${data.vendors?.name ?? ""}` : "Purchase request";
  return { title: `${name}` };
}

type SnapshotLine = {
  line_no: number;
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
  discount_amount: number;
  line_total: number;
};

export default async function PurchaseRequestPage({
  params,
}: PageProps<"/purchase-requests/[id]">) {
  const user = await requireRole(COMMERCIAL_READ_ROLES);
  const { id } = await params;
  const supabase = await createClient();
  const { data: pr } = await supabase
    .from("purchase_requests")
    .select(
      "*, vendors(id, name, status), companies(code, legal_name), creator:profiles!purchase_requests_created_by_fkey(full_name), requirements(id, requirement_code, title, technical_review_policy, no_review_reason), quotations(id, revision_number, valid_until, status, quotation_items(id, line_no, description, quantity, units(code))), purchase_request_items(*, units(code))",
    )
    .eq("id", id)
    .order("line_no", { referencedTable: "purchase_request_items" })
    .maybeSingle();
  if (!pr) notFound();

  const [
    { data: totals },
    { data: approvals },
    { data: po },
    { data: reviews },
    { data: companies },
    { data: approvers },
  ] = await Promise.all([
    supabase
      .from("purchase_request_totals")
      .select("*")
      .eq("purchase_request_id", id)
      .maybeSingle(),
    supabase
      .from("approvals")
      .select(
        "*, approver:profiles!approvals_decided_by_fkey(full_name), recorder:profiles!approvals_recorded_by_fkey(full_name), submitter:profiles!approvals_submitted_by_fkey(full_name)",
      )
      .eq("purchase_request_id", id)
      .order("pr_revision", { ascending: false }),
    supabase
      .from("purchase_orders")
      .select("id, po_number, po_date, status")
      .eq("purchase_request_id", id)
      .maybeSingle(),
    supabase
      .from("technical_reviews")
      .select("department, status, quotation_id, decided_at, required_changes")
      .eq("requirement_id", pr.requirement_id)
      .neq("status", "pending")
      .order("decided_at", { ascending: false }),
    supabase.from("companies").select("id, code, legal_name").eq("is_active", true).order("code"),
    supabase
      .from("user_roles")
      .select("user_id, profiles(full_name, is_active)")
      .eq("role_code", "approver"),
  ]);
  const [{ data: poDocs }, poFacts] = await Promise.all([
    po
      ? supabase
        .from("documents")
        .select("id, file_name, mime_type")
        .eq("purchase_order_id", po.id)
        .eq("status", "active")
        .is("url", null)
      : Promise.resolve({ data: [] as { id: string; file_name: string; mime_type: string | null }[] }),
    loadPoFacts(supabase, po ? [{ id: po.id, status: po.status }] : []),
  ]);

  const isProcurement = user.roles.includes("procurement");
  const isDraft = pr.status === "draft" && isProcurement;
  const today = todayJakarta();
  const expired = !!pr.quotations?.valid_until && pr.quotations.valid_until < today;
  const policy = pr.requirements?.technical_review_policy;
  const required = DEPARTMENTS.filter((d) => policy?.includes(d.value));
  const gate = required.map((d) => {
    const latest = (reviews ?? []).find(
      (r) =>
        r.department === d.value && (r.quotation_id === null || r.quotation_id === pr.quotation_id),
    );
    return { ...d, status: latest?.status ?? null, changes: latest?.required_changes ?? null };
  });
  const gateOk = gate.every((g) => g.status === "accepted" || g.status === "accepted_with_changes");
  const onPr = new Set(pr.purchase_request_items.map((l) => l.quotation_item_id));
  const notOnPr = (pr.quotations?.quotation_items ?? []).filter((l) => !onPr.has(l.id));
  // The approver may not be the PR's creator or submitter (BR-18); the database checks it too.
  const approverOptions = (approvers ?? [])
    .filter((a) => a.profiles?.is_active && a.user_id !== pr.created_by && a.user_id !== user.id)
    .map((a) => ({ value: a.user_id, label: a.profiles?.full_name ?? "" }));

  const progress = stageOfPurchaseRequest({ status: pr.status, po: po ? poFacts.get(po.id) : null });
  const mine = !!progress.next && isMine(progress.next.owner, user.roles);
  const canCancel = isProcurement && (pr.status === "draft" || pr.status === "rejected");

  return (
    <>
      <BackLink href={`/requirements/${pr.requirement_id}`}><Code>{pr.requirements?.requirement_code}</Code> {pr.requirements?.title}</BackLink>
      <PageHeader
        code={pr.pr_number ?? "Draft purchase request"}
        title={pr.vendors?.name ?? "—"}
        meta={`Revision ${pr.revision} · ${pr.companies?.code} ${pr.companies?.legal_name} · ${pr.currency_code} · created by ${pr.creator?.full_name ?? "—"}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {expired && <StatusBadge tone="warning">Quotation expired</StatusBadge>}
            {pr.vendors?.status === "blocked" && <StatusBadge tone="danger">Vendor blocked</StatusBadge>}
            <Status map={PR_STATUS} value={pr.status} />
            {canCancel && (
              <ConfirmAction
                trigger="Cancel…"
                title={`Cancel ${pr.pr_number ?? "this draft purchase request"}?`}
                consequence="It stays in the records as cancelled and can't be submitted again. The quotation's lines become free for another purchase request."
                confirmLabel="Cancel purchase request"
                action={cancelPurchaseRequest.bind(null, id)}
              >
                <Input name="reason" placeholder="Reason" aria-label="Reason for cancelling" required />
              </ConfirmAction>
            )}
          </div>
        }
        stage={<StageLine stage={progress.stage} next={progress.next} variant="full" />}
        next={<NextSentence step={progress.next} mine={mine} />}
      />
      {pr.status === "cancelled" && (
        <p className="mb-6 text-sm text-muted-foreground">Cancelled: {pr.cancel_reason}</p>
      )}

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 content-start gap-10">
          {isProcurement && pr.status === "draft" && (
            <Section title="Ready to submit?">
              {!gateOk && (
                <p className="text-sm text-tone-warning-fg">
                  Submitting needs an accepted review from each department (see Technical review).
                </p>
              )}
              <ActionForm
                action={submitPurchaseRequest.bind(null, id)}
                submitLabel="Submit for signature" submitIcon={<ACTION_ICONS.submit />}
                className="grid gap-2"
              >
                <p className="text-sm text-muted-foreground">
                  Freezes this revision. Then get the PO signed on paper and record the result here.
                </p>
              </ActionForm>
            </Section>
          )}

          {isProcurement && pr.status === "submitted" && (
            <Section title="Record management's decision" aside="Signed or rejected on paper">
              <div className="grid gap-8 text-sm md:grid-cols-2">
                <ActionForm
                  action={recordSignedPo.bind(null, id)}
                  submitLabel="Record signed PO" submitIcon={<ACTION_ICONS.accept />}
                  className="grid content-start gap-3"
                >
                  <p className="font-medium">Signed</p>
                  <SelectField
                    label="Signed by"
                    name="approver_id"
                    id="po-approver"
                    options={approverOptions}
                    placeholder="Choose"
                    required
                  />
                  <Field
                    label="Signing date"
                    name="decided_on"
                    id="po-signed-on"
                    type="date"
                    max={today}
                    defaultValue={today}
                    required
                  />
                  <Field label="PO number" name="po_number" required maxLength={60} />
                  <Field label="PO date" name="po_date" type="date" defaultValue={today} required />
                  <div className="grid gap-1.5">
                    <Label htmlFor="po-file">Scanned signed PO</Label>
                    <Input
                      id="po-file"
                      type="file"
                      name="file"
                      required
                      accept=".pdf,.jpg,.jpeg,.png"
                    />
                  </div>
                </ActionForm>
                <ActionForm
                  action={recordRejection.bind(null, id)}
                  submitLabel="Record rejection" submitIcon={<ACTION_ICONS.reject />}
                  submitVariant="outline"
                  className="grid content-start gap-3 border-t pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-8"
                >
                  <p className="font-medium">Rejected</p>
                  <SelectField
                    label="Rejected by"
                    name="approver_id"
                    id="reject-approver"
                    options={approverOptions}
                    placeholder="Choose"
                    required
                  />
                  <Field
                    label="Date"
                    name="decided_on"
                    id="reject-on"
                    type="date"
                    max={today}
                    defaultValue={today}
                    required
                  />
                  <TextAreaField label="Reason given" name="comment" required />
                </ActionForm>
              </div>
              <ActionForm
                action={recallPurchaseRequest.bind(null, id)}
                submitLabel="Recall to draft"
                submitVariant="outline"
                className="grid gap-2 border-t pt-4 text-sm"
              >
                <p className="text-muted-foreground">
                  To change something before it is signed. Resubmitting creates a new revision.
                </p>
              </ActionForm>
            </Section>
          )}

          {isProcurement && pr.status === "rejected" && (
            <Section title="Revise after the rejection">
              <ActionForm
                action={revisePurchaseRequest.bind(null, id)}
                submitLabel="Revise"
                className="grid gap-2 text-sm"
              >
                <p className="text-muted-foreground">
                  Opens revision {pr.revision + 1} as a draft. The rejected revision stays in the history.
                </p>
              </ActionForm>
            </Section>
          )}

          <Section
            title="Lines"
            count={pr.purchase_request_items.length}
            aside={
              <Link href={`/quotations/${pr.quotation_id}`} className="text-primary hover:underline">
                From quotation revision {pr.quotations?.revision_number}
              </Link>
            }
          >
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">#</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Quantity</TableHead>
                    <TableHead className="text-right">Unit price</TableHead>
                    <TableHead className="text-right">Discount</TableHead>
                    <TableHead className="text-right">Line total</TableHead>
                    {isDraft && <TableHead />}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pr.purchase_request_items.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="tabular text-muted-foreground">{l.line_no}</TableCell>
                      <TableCell className="whitespace-normal font-medium">{l.description}</TableCell>
                      <TableCell className="tabular text-right">
                        {formatQuantity(l.quantity)} {l.units?.code}
                      </TableCell>
                      <TableCell className="tabular text-right">{formatMoney(l.unit_price)}</TableCell>
                      <TableCell className="tabular text-right">{formatMoney(l.discount_amount)}</TableCell>
                      <TableCell className="tabular text-right font-medium">{formatMoney(l.line_total)}</TableCell>
                      {isDraft && (
                        <TableCell className="text-right">
                          <EditDialog title={`Edit line ${l.line_no}`} action={setLine.bind(null, id, l.quotation_item_id)}>
                            <Field
                              label="Quantity"
                              name="quantity"
                              type="number"
                              min={0}
                              step="any"
                              defaultValue={l.quantity}
                              hint="0 removes the line from this request"
                              required
                            />
                          </EditDialog>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <RuledTotals
              currency={pr.currency_code}
              subtotal={totals?.subtotal}
              components={[
                { label: "Discount", amount: pr.discount_amount, sign: "−" },
                { label: "Tax", amount: pr.tax_amount },
                { label: "Shipping", amount: pr.shipping_amount },
                { label: "Other costs", amount: pr.other_costs },
              ]}
              total={totals?.total}
            />
            {isDraft && notOnPr.length > 0 && (
              <div className="grid gap-2 border-t pt-4">
                <p className="text-sm font-medium">Other lines of the quotation</p>
                {notOnPr.map((l) => (
                  <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="min-w-48 flex-1">
                      {l.description}{" "}
                      <span className="text-muted-foreground">
                        (quoted {formatQuantity(l.quantity)} {l.units?.code})
                      </span>
                    </span>
                    <EditDialog
                      title={`Add ${l.description}`}
                      label="Add"
                      submitLabel="Add line"
                      icon={<ACTION_ICONS.create />}
                      action={setLine.bind(null, id, l.id)}
                    >
                      <Field
                        label="Quantity"
                        name="quantity"
                        type="number"
                        min="0.001"
                        step="any"
                        defaultValue={l.quantity}
                        required
                      />
                    </EditDialog>
                  </div>
                ))}
              </div>
            )}
          </Section>

          <Section
            title="Request"
            aside={isDraft && (
              <EditDialog title="Edit request" action={updatePurchaseRequest.bind(null, id)}>
                    <div className="grid items-start gap-4 sm:grid-cols-4">
                      <SelectField
                        label="Buying company"
                        name="company_id"
                        defaultValue={pr.company_id}
                        options={(companies ?? []).map((c) => ({
                          value: c.id,
                          label: `${c.code} · ${c.legal_name}`,
                        }))}
                        className="sm:col-span-2"
                      />
                      <div className="sm:col-span-2" />
                      <TextAreaField
                        label="Justification"
                        name="justification"
                        defaultValue={pr.justification ?? ""}
                        className="sm:col-span-2"
                        placeholder="Why this purchase is needed"
                      />
                      <TextAreaField
                        label="Why this vendor"
                        name="selection_rationale"
                        defaultValue={pr.selection_rationale ?? ""}
                        className="sm:col-span-2"
                        placeholder="Price, technical fit, lead time…"
                      />
                      <Field label="Discount" name="discount_amount" type="number" min={0} step="0.01" defaultValue={pr.discount_amount} />
                      <Field label="Tax" name="tax_amount" type="number" min={0} step="0.01" defaultValue={pr.tax_amount} />
                      <Field label="Shipping" name="shipping_amount" type="number" min={0} step="0.01" defaultValue={pr.shipping_amount} />
                      <Field label="Other costs" name="other_costs" type="number" min={0} step="0.01" defaultValue={pr.other_costs} />
                      <TextAreaField
                        label="Payment terms"
                        name="payment_terms"
                        defaultValue={pr.payment_terms ?? ""}
                        className="sm:col-span-2"
                      />
                      <SelectField
                        label="Incoterm"
                        name="incoterm"
                        defaultValue={pr.incoterm ?? ""}
                        options={INCOTERMS}
                        placeholder="Not stated"
                      />
                      <Field label="Incoterm place" name="incoterm_place" defaultValue={pr.incoterm_place ?? ""} />
                      {(expired || pr.expired_quote_acknowledged) && (
                        <label className="flex items-center gap-2 text-sm sm:col-span-4">
                          <Checkbox name="expired_quote_acknowledged" defaultChecked={pr.expired_quote_acknowledged} />
                          The quotation expired on {formatDate(pr.quotations?.valid_until)}; submit it anyway (the
                          approver sees a warning)
                        </label>
                      )}
                    </div>
              </EditDialog>
            )}
          >
            <Facts
              items={[
                { label: "Justification", value: pr.justification },
                { label: "Why this vendor", value: pr.selection_rationale },
                { label: "Payment terms", value: pr.payment_terms },
                { label: "Incoterm", value: [pr.incoterm, pr.incoterm_place].filter(Boolean).join(" ") },
                ...(pr.expired_quote_acknowledged
                  ? [{ label: "Expired quotation", value: "Acknowledged when submitted" }]
                  : []),
              ]}
            />
          </Section>

          <DocumentsPanel
            parentType="purchase_request"
            parentId={id}
            pagePath={`/purchase-requests/${id}`}
            canAttach={isProcurement && pr.status !== "approved"}
            variant="section"
          />
        </div>

        <aside className="grid min-w-0 content-start gap-10">
          {po && (
            <Section title="Purchase order">
              <div className="grid gap-1.5 text-sm">
                <p className="flex flex-wrap items-center gap-2">
                  <Link href={`/purchase-orders/${po.id}`} className="font-mono font-medium text-primary hover:underline">
                    {po.po_number}
                  </Link>
                  <span className="text-muted-foreground">{formatDate(po.po_date)}</span>
                  <Status map={PO_STATUS} value={po.status} />
                </p>
                {(poDocs ?? []).map((d) => (
                  <DocumentLink key={d.id} id={d.id} fileName={d.file_name} mimeType={d.mime_type ?? ""} className="inline-flex items-center gap-1.5 text-primary hover:underline">
                    <FileTextIcon className="size-4 shrink-0" />
                    {d.file_name}
                  </DocumentLink>
                ))}
                <p className="text-xs text-muted-foreground">Invoices and payments are recorded on the PO.</p>
              </div>
            </Section>
          )}

          <Section title="Approval history" count={(approvals ?? []).length}>
            {(approvals ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">Not submitted yet.</p>
            ) : (
              <ol className="grid gap-5 text-sm">
                {(approvals ?? []).map((a) => {
                  const lines = (a.snapshot as { lines?: SnapshotLine[] }).lines ?? [];
                  const stamped = a.decided_on && (a.decision === "approved" || a.decision === "rejected");
                  return (
                    <li key={a.id} className="grid grid-cols-[1fr_auto] items-start gap-x-3 gap-y-1">
                      <p className="font-medium tabular">Revision {a.pr_revision} · {formatMoney(a.snapshot_total, a.currency_code)}</p>
                      <div className="row-span-2">
                        {stamped ? (
                          <DecisionStamp decision={a.decision as "approved" | "rejected"} date={formatStampDate(a.decided_on)} />
                        ) : (
                          <Status map={APPROVAL_DECISION} value={a.decision} />
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Submitted {formatDateTime(a.submitted_at)} by {a.submitter?.full_name}
                        {a.decided_on &&
                          ` · ${a.decision === "approved" ? "signed" : "decided"} by ${a.approver?.full_name} on ${formatDate(a.decided_on)}, recorded by ${a.recorder?.full_name}`}
                      </p>
                      {a.comment && <p className="col-span-2">Reason: {a.comment}</p>}
                      <details className="col-span-2">
                        <summary className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"><ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
                          What was submitted
                        </summary>
                        <ul className="mt-2 grid gap-1 text-xs">
                          {lines.map((l) => (
                            <li key={l.line_no} className="tabular">
                              {l.line_no}. {l.description} — {formatQuantity(l.quantity)} {l.unit} × {formatMoney(l.unit_price)} ={" "}
                              {formatMoney(l.line_total)}
                            </li>
                          ))}
                        </ul>
                      </details>
                    </li>
                  );
                })}
              </ol>
            )}
          </Section>

          <Section title="Technical review">
            <div className="grid gap-2 text-sm">
              {policy?.length === 0 && (
                <p className="text-muted-foreground">
                  Not needed: Procurement takes the technical responsibility.
                  {pr.requirements?.no_review_reason && <span className="block">Reason: {pr.requirements.no_review_reason}</span>}
                </p>
              )}
              {gate.map((g) => (
                <div key={g.value} className="grid gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span>{g.label}</span>
                    {g.status ? (
                      <Status map={REVIEW_STATUS} value={g.status} />
                    ) : (
                      <StatusBadge tone="warning">No decision</StatusBadge>
                    )}
                  </div>
                  {g.changes && <p className="text-xs text-muted-foreground">Changes: {g.changes}</p>}
                </div>
              ))}
            </div>
          </Section>

          <AuditHistory
            tables={["purchase_requests", "purchase_request_items", "approvals"]}
            recordId={id}
            variant="section"
          />
        </aside>
      </div>
    </>
  );
}

