import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AuditHistory } from "@/components/audit-history";
import { Code } from "@/components/code";
import { DocumentsPanel } from "@/components/documents-panel";
import { Field, SelectField, TextAreaField } from "@/components/form-fields";
import { PageHeader } from "@/components/page-header";
import { Status } from "@/components/status";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  todayJakarta,
} from "@/lib/format";
import { APPROVAL_DECISION, DEPARTMENTS, INCOTERMS, PR_STATUS, REVIEW_STATUS } from "@/lib/status";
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

export const metadata = { title: "Purchase request · Procurement Hub" };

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
      "*, vendors(id, name, status), companies(code, legal_name), creator:profiles!purchase_requests_created_by_fkey(full_name), requirements(id, requirement_code, title, technical_review_policy), quotations(id, revision_number, valid_until, status, quotation_items(id, line_no, description, quantity, units(code))), purchase_request_items(*, units(code))",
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
  const { data: poDocs } = po
    ? await supabase
        .from("documents")
        .select("id, file_name")
        .eq("purchase_order_id", po.id)
        .eq("status", "active")
    : { data: [] };

  const isProcurement = user.roles.includes("procurement");
  const isDraft = pr.status === "draft" && isProcurement;
  const today = todayJakarta();
  const expired = !!pr.quotations?.valid_until && pr.quotations.valid_until < today;
  const policy = pr.requirements?.technical_review_policy;
  const required = DEPARTMENTS.filter((d) => policy === "both" || policy === d.value);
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

  return (
    <>
      <Link
        href={`/requirements/${pr.requirement_id}`}
        className="text-sm text-muted-foreground hover:underline"
      >
        ← <Code>{pr.requirements?.requirement_code}</Code> {pr.requirements?.title}
      </Link>
      <PageHeader
        title={
          pr.pr_number
            ? `${pr.pr_number} · ${pr.vendors?.name}`
            : `Draft purchase request · ${pr.vendors?.name}`
        }
        description={`Revision ${pr.revision} · ${pr.companies?.code} ${pr.companies?.legal_name} · ${pr.currency_code} · created by ${pr.creator?.full_name ?? "—"}`}
        actions={
          <div className="flex items-center gap-2">
            {expired && <StatusBadge tone="warning">Quotation expired</StatusBadge>}
            {pr.vendors?.status === "blocked" && (
              <StatusBadge tone="danger">Vendor blocked</StatusBadge>
            )}
            <Status map={PR_STATUS} value={pr.status} />
          </div>
        }
      />
      {pr.status === "cancelled" && (
        <p className="mb-6 text-sm text-muted-foreground">Cancelled: {pr.cancel_reason}</p>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        <div className="grid min-w-0 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle>Lines</CardTitle>
              <Link
                href={`/quotations/${pr.quotation_id}`}
                className="text-sm text-primary hover:underline"
              >
                Quotation, revision {pr.quotations?.revision_number}
              </Link>
            </CardHeader>
            <CardContent className="grid gap-4">
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">#</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead className="text-right">Quantity</TableHead>
                      <TableHead className="text-right">Unit price</TableHead>
                      <TableHead className="text-right">Discount</TableHead>
                      <TableHead className="text-right">Line total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pr.purchase_request_items.map((l) => (
                      <TableRow key={l.id}>
                        <TableCell className="tabular text-muted-foreground">{l.line_no}</TableCell>
                        <TableCell className="whitespace-normal font-medium">
                          {l.description}
                        </TableCell>
                        <TableCell className="text-right">
                          {isDraft ? (
                            <ActionForm
                              action={setLine.bind(null, id, l.quotation_item_id)}
                              submitLabel="Save"
                              className="flex items-center justify-end gap-2"
                            >
                              <Input
                                name="quantity"
                                type="number"
                                min={0}
                                step="any"
                                defaultValue={l.quantity}
                                className="w-24"
                                aria-label={`Quantity, line ${l.line_no} (0 removes it)`}
                              />
                            </ActionForm>
                          ) : (
                            <span className="tabular">
                              {formatQuantity(l.quantity)} {l.units?.code}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="tabular text-right">
                          {formatMoney(l.unit_price)}
                        </TableCell>
                        <TableCell className="tabular text-right">
                          {formatMoney(l.discount_amount)}
                        </TableCell>
                        <TableCell className="tabular text-right font-medium">
                          {formatMoney(l.line_total)}
                        </TableCell>
                      </TableRow>
                    ))}
                    <TotalRow label="Lines" value={formatMoney(totals?.subtotal)} />
                    <TotalRow
                      label="Discount, tax, shipping, other"
                      value={`− ${formatMoney(pr.discount_amount)} + ${formatMoney(pr.tax_amount)} + ${formatMoney(pr.shipping_amount)} + ${formatMoney(pr.other_costs)}`}
                    />
                    <TotalRow
                      label="Total"
                      value={formatMoney(totals?.total, pr.currency_code)}
                      strong
                    />
                  </TableBody>
                </Table>
              </div>
              {isDraft && notOnPr.length > 0 && (
                <div className="grid gap-2">
                  <p className="text-sm font-medium">Other lines of the quotation</p>
                  {notOnPr.map((l) => (
                    <ActionForm
                      key={l.id}
                      action={setLine.bind(null, id, l.id)}
                      submitLabel="Add"
                      className="flex flex-wrap items-center gap-2 text-sm"
                    >
                      <span className="min-w-48 flex-1">
                        {l.description}{" "}
                        <span className="text-muted-foreground">
                          (quoted {formatQuantity(l.quantity)} {l.units?.code})
                        </span>
                      </span>
                      <Input
                        name="quantity"
                        type="number"
                        min="0.001"
                        step="any"
                        defaultValue={l.quantity}
                        className="w-24"
                        aria-label={`Quantity for ${l.description}`}
                      />
                    </ActionForm>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Request</CardTitle>
            </CardHeader>
            <CardContent>
              {!isDraft ? (
                <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                  <Fact label="Justification" value={pr.justification} />
                  <Fact label="Why this vendor" value={pr.selection_rationale} />
                  <Fact label="Payment terms" value={pr.payment_terms} />
                  <Fact
                    label="Incoterm"
                    value={[pr.incoterm, pr.incoterm_place].filter(Boolean).join(" ")}
                  />
                  {pr.expired_quote_acknowledged && (
                    <Fact label="Expired quotation" value="Acknowledged when submitted (D-38)" />
                  )}
                </dl>
              ) : (
                <ActionForm
                  action={updatePurchaseRequest.bind(null, id)}
                  submitLabel="Save changes"
                >
                  <div className="grid gap-4 sm:grid-cols-4">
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
                    <Field
                      label="Discount"
                      name="discount_amount"
                      type="number"
                      min={0}
                      step="0.01"
                      defaultValue={pr.discount_amount}
                    />
                    <Field
                      label="Tax"
                      name="tax_amount"
                      type="number"
                      min={0}
                      step="0.01"
                      defaultValue={pr.tax_amount}
                    />
                    <Field
                      label="Shipping"
                      name="shipping_amount"
                      type="number"
                      min={0}
                      step="0.01"
                      defaultValue={pr.shipping_amount}
                    />
                    <Field
                      label="Other costs"
                      name="other_costs"
                      type="number"
                      min={0}
                      step="0.01"
                      defaultValue={pr.other_costs}
                    />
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
                    <Field
                      label="Incoterm place"
                      name="incoterm_place"
                      defaultValue={pr.incoterm_place ?? ""}
                    />
                    {(expired || pr.expired_quote_acknowledged) && (
                      <label className="flex items-center gap-2 text-sm sm:col-span-4">
                        <Checkbox
                          name="expired_quote_acknowledged"
                          defaultChecked={pr.expired_quote_acknowledged}
                        />
                        The quotation expired on {formatDate(pr.quotations?.valid_until)}; submit it
                        anyway (the approver sees a warning, D-38)
                      </label>
                    )}
                  </div>
                </ActionForm>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Approval history</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 text-sm">
              {(approvals ?? []).length === 0 && (
                <p className="text-muted-foreground">Not submitted yet.</p>
              )}
              {(approvals ?? []).map((a) => {
                const lines = (a.snapshot as { lines?: SnapshotLine[] }).lines ?? [];
                return (
                  <div key={a.id} className="grid gap-2 rounded-md border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">
                        Revision {a.pr_revision} · {formatMoney(a.snapshot_total, a.currency_code)}
                      </span>
                      <Status map={APPROVAL_DECISION} value={a.decision} />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Submitted {formatDateTime(a.submitted_at)} by {a.submitter?.full_name}
                      {a.decided_on &&
                        ` · ${a.decision === "approved" ? "signed" : "decided"} by ${a.approver?.full_name} on ${formatDate(a.decided_on)}, recorded by ${a.recorder?.full_name}`}
                    </p>
                    {a.comment && <p>Reason: {a.comment}</p>}
                    <details>
                      <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                        What was submitted
                      </summary>
                      <ul className="mt-2 grid gap-1">
                        {lines.map((l) => (
                          <li key={l.line_no} className="tabular">
                            {l.line_no}. {l.description} — {formatQuantity(l.quantity)} {l.unit} ×{" "}
                            {formatMoney(l.unit_price)} = {formatMoney(l.line_total)}
                          </li>
                        ))}
                      </ul>
                    </details>
                  </div>
                );
              })}
            </CardContent>
          </Card>
          <DocumentsPanel
            parentType="purchase_request"
            parentId={id}
            pagePath={`/purchase-requests/${id}`}
            canAttach={isProcurement && pr.status !== "approved"}
          />
        </div>

        <div className="grid content-start gap-6">
          {po && (
            <Card>
              <CardHeader>
                <CardTitle>Purchase order</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-1 text-sm">
                <p>
                  <Link href={`/purchase-orders/${po.id}`} className="font-medium text-primary hover:underline">
                    {po.po_number}
                  </Link>{" "}
                  · {formatDate(po.po_date)} · {po.status}
                </p>
                {(poDocs ?? []).map((d) => (
                  <a
                    key={d.id}
                    href={`/documents/${d.id}`}
                    className="text-primary hover:underline"
                  >
                    {d.file_name}
                  </a>
                ))}
                <p className="text-xs text-muted-foreground">
                  Invoices and payments are recorded on the PO.
                </p>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Technical review</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm">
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
                  {g.changes && (
                    <p className="text-xs text-muted-foreground">Changes: {g.changes}</p>
                  )}
                </div>
              ))}
              {!gateOk && pr.status === "draft" && (
                <p className="text-tone-warning-fg">
                  Submitting needs an accepted review from each department.
                </p>
              )}
            </CardContent>
          </Card>

          {isProcurement && pr.status === "draft" && (
            <Card>
              <CardHeader>
                <CardTitle>Submit</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 text-sm">
                <ActionForm
                  action={submitPurchaseRequest.bind(null, id)}
                  submitLabel="Submit for signature"
                  className="grid gap-2"
                >
                  <p className="text-muted-foreground">
                    Freezes this revision. Then get the PO signed on paper and record the result
                    here.
                  </p>
                </ActionForm>
                <CancelForm id={id} />
              </CardContent>
            </Card>
          )}

          {isProcurement && pr.status === "submitted" && (
            <Card>
              <CardHeader>
                <CardTitle>Record management&apos;s decision</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-5 text-sm">
                <ActionForm
                  action={recordSignedPo.bind(null, id)}
                  submitLabel="Record signed PO"
                  className="grid gap-3"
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
                  submitLabel="Record rejection"
                  submitVariant="outline"
                  className="grid gap-3 border-t pt-4"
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
                <ActionForm
                  action={recallPurchaseRequest.bind(null, id)}
                  submitLabel="Recall to draft"
                  submitVariant="outline"
                  className="grid gap-2 border-t pt-4"
                >
                  <p className="text-muted-foreground">
                    To change something before it is signed. Resubmitting creates a new revision.
                  </p>
                </ActionForm>
              </CardContent>
            </Card>
          )}

          {isProcurement && pr.status === "rejected" && (
            <Card>
              <CardHeader>
                <CardTitle>Next step</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 text-sm">
                <ActionForm
                  action={revisePurchaseRequest.bind(null, id)}
                  submitLabel="Revise"
                  className="grid gap-2"
                >
                  <p className="text-muted-foreground">
                    Opens revision {pr.revision + 1} as a draft. The rejected revision stays in the
                    history.
                  </p>
                </ActionForm>
                <CancelForm id={id} />
              </CardContent>
            </Card>
          )}
          <AuditHistory
            tables={["purchase_requests", "purchase_request_items", "approvals"]}
            recordId={id}
          />
        </div>
      </div>
    </>
  );
}

function CancelForm({ id }: { id: string }) {
  return (
    <details className="border-t pt-4">
      <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
        Cancel this purchase request
      </summary>
      <ActionForm
        action={cancelPurchaseRequest.bind(null, id)}
        submitLabel="Cancel purchase request"
        submitVariant="destructive"
        className="mt-3 grid gap-3"
      >
        <Input name="reason" placeholder="Reason" aria-label="Reason for cancelling" required />
      </ActionForm>
    </details>
  );
}

function Fact({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="whitespace-pre-line">{value || "—"}</dd>
    </div>
  );
}

function TotalRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <TableRow className="bg-muted/30">
      <TableCell colSpan={5} className="text-right text-muted-foreground">
        {label}
      </TableCell>
      <TableCell className={`tabular text-right ${strong ? "text-base font-semibold" : ""}`}>
        {value}
      </TableCell>
    </TableRow>
  );
}
