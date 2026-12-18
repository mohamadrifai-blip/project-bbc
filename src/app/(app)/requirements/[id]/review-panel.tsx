import { DocumentLink } from "@/components/document-link";
import { ActionForm } from "@/components/action-form";
import { SelectField, TextAreaField } from "@/components/form-fields";
import { Status } from "@/components/status";
import { Section } from "@/components/section";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Role } from "@/lib/auth/permissions";
import { formatDateTime, formatQuantity } from "@/lib/format";
import { DEPARTMENTS, labelOf, REVIEW_STATUS, reviewersLabel } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { decideReview, requestReview } from "../sourcing-actions";

const DECISIONS = [
  { value: "accepted", label: "Accepted" },
  { value: "accepted_with_changes", label: "Accepted with changes" },
  { value: "rejected", label: "Rejected" },
];

type Line = {
  quotation_id: string | null; vendor_name: string | null; revision_number: number | null; quotation_status: string | null;
  line_no: number | null; requirement_item_id: string | null; description: string | null; specifications: string | null;
  quantity: number | null; unit_code: string | null; product_name: string | null;
};

/** Technical review (D-05): history for everyone allowed (matrix row 10), request for Procurement, decision for the department. */
export async function ReviewPanel({
  requirementId,
  policy,
  noReviewReason,
  status,
  roles,
}: {
  requirementId: string;
  policy: string[] | null;
  noReviewReason: string | null;
  status: string;
  roles: Role[];
}) {
  const supabase = await createClient();
  const isReviewer = roles.some((r) => r === "rnd" || r === "developer" || r === "project");
  const canSeeLines = isReviewer || roles.some((r) => ["procurement", "admin", "approver"].includes(r));
  const [{ data: reviews }, { data: lines }] = await Promise.all([
    supabase
      .from("technical_reviews")
      .select("*, reviewer:profiles!technical_reviews_reviewer_id_fkey(full_name)")
      .eq("requirement_id", requirementId)
      .order("created_at", { ascending: false }),
    canSeeLines
      ? supabase.from("quotation_technical_lines").select("*").eq("requirement_id", requirementId).order("line_no")
      : Promise.resolve({ data: [] as Line[] }),
  ]);
  const vendorOf = new Map((lines ?? []).map((l) => [l.quotation_id, `${l.vendor_name} (rev. ${l.revision_number})`]));
  const activeQuotes = [...new Map((lines ?? []).filter((l) => l.quotation_status === "active").map((l) => [l.quotation_id, l])).values()];
  const departments = DEPARTMENTS.filter((d) => policy?.includes(d.value));
  const canRequest = roles.includes("procurement") && status === "in_progress";

  return (
    <>
      <Section title="Technical review"><div className="grid gap-4 text-sm">
          {policy?.length === 0 ? (
            <p className="text-muted-foreground">
              Not needed: Procurement takes the technical responsibility.{noReviewReason && <> Reason: {noReviewReason}</>}
            </p>
          ) : (
            <p className="text-muted-foreground">Required from: {reviewersLabel(policy) ?? "set when Procurement accepts"}.</p>
          )}
          {(reviews ?? []).length === 0 && policy?.length !== 0 && <p className="text-muted-foreground">No reviews requested yet.</p>}
          <ol className="grid gap-4">
            {(reviews ?? []).map((r) => (
              <li key={r.id} className="grid gap-2 border-l-2 py-1 pl-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">
                    {labelOf(DEPARTMENTS, r.department)}
                    <span className="font-normal text-muted-foreground"> · {r.quotation_id ? (vendorOf.get(r.quotation_id) ?? "one quotation") : "all quotations"}</span>
                  </span>
                  <Status map={REVIEW_STATUS} value={r.status} />
                </div>
                <p className="text-xs text-muted-foreground">
                  Requested {formatDateTime(r.created_at)}
                  {r.decided_at && ` · decided ${formatDateTime(r.decided_at)} by ${r.reviewer?.full_name ?? "—"}`}
                </p>
                {r.technical_notes && <Note label="Notes" value={r.technical_notes} />}
                {r.specification_gaps && <Note label="Specification gaps" value={r.specification_gaps} />}
                {r.required_changes && <Note label="Required changes" value={r.required_changes} />}
                {r.status === "pending" && roles.includes(r.department as Role) && (
                  <ActionForm action={decideReview.bind(null, requirementId, r.id)} submitLabel="Record decision" className="mt-2 grid gap-3 border-t pt-3">
                    <SelectField label="Decision" name="decision" id={`decision-${r.id}`} options={DECISIONS} placeholder="Choose" required />
                    <TextAreaField label="Technical notes" name="technical_notes" id={`notes-${r.id}`} />
                    <TextAreaField label="Specification gaps" name="specification_gaps" id={`gaps-${r.id}`} />
                    <TextAreaField label="Required changes" name="required_changes" id={`changes-${r.id}`} placeholder="Required when accepting with changes or rejecting" />
                  </ActionForm>
                )}
              </li>
            ))}
          </ol>
          {canRequest && departments.length > 0 && (
            <ActionForm action={requestReview.bind(null, requirementId)} submitLabel="Request review" className="grid gap-3 border-t pt-4 sm:grid-cols-2">
              <SelectField label="Department" name="department" options={departments} placeholder="Choose" required />
              <SelectField
                label="Quotation"
                name="quotation_id"
                options={activeQuotes.map((q) => ({ value: q.quotation_id ?? "", label: vendorOf.get(q.quotation_id) ?? "" }))}
                placeholder="All quotations"
              />
            </ActionForm>
          )}
        </div></Section>
      {isReviewer && <TechnicalLines lines={(lines ?? []).filter((l) => l.quotation_status === "active")} />}
    </>
  );
}

/** What reviewers see of the quotations: descriptions and quantities, never prices (D-06). */
async function TechnicalLines({ lines }: { lines: Line[] }) {
  const supabase = await createClient();
  const quoteIds = [...new Set(lines.map((l) => l.quotation_id).filter((id): id is string => !!id))];
  const { data: docs } = quoteIds.length
    ? await supabase.from("documents").select("id, file_name, mime_type, quotation_id").in("quotation_id", quoteIds).eq("status", "active").is("url", null)
    : { data: [] };
  const groups = Map.groupBy(lines, (l) => l.quotation_id);

  return (
    <Section title="Quoted lines (no prices)"><div className="grid gap-6">
        {groups.size === 0 && <p className="text-sm text-muted-foreground">No quotations recorded yet.</p>}
        {[...groups.entries()].map(([quoteId, rows]) => (
          <section key={quoteId} className="grid gap-2">
            <h3 className="text-sm font-semibold">{rows[0].vendor_name} <span className="font-normal text-muted-foreground">· revision {rows[0].revision_number}</span></h3>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">#</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Quantity</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((l) => (
                    <TableRow key={`${quoteId}-${l.line_no}`}>
                      <TableCell className="tabular text-muted-foreground">{l.line_no}</TableCell>
                      <TableCell className="whitespace-normal">
                        <span className="font-medium">{l.description}</span>
                        {(l.specifications || l.product_name) && (
                          <span className="block text-xs text-muted-foreground">{[l.product_name, l.specifications].filter(Boolean).join(" · ")}</span>
                        )}
                      </TableCell>
                      <TableCell className="tabular text-right">{formatQuantity(l.quantity)} {l.unit_code}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {(docs ?? []).filter((d) => d.quotation_id === quoteId).map((d) => (
              <DocumentLink key={d.id} id={d.id} fileName={d.file_name} mimeType={d.mime_type ?? ""} className="text-sm text-primary hover:underline" />
            ))}
          </section>
        ))}
      </div></Section>
  );
}

function Note({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="whitespace-pre-line">{value}</p>
    </div>
  );
}
