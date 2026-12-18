import { ChevronRight, ExternalLink, FileText, Link2 } from "lucide-react";
import { ACTION_ICONS } from "@/components/icons";
import { DocumentLink } from "@/components/document-link";
import { ActionForm } from "@/components/action-form";
import { Field, NativeSelect, SelectField } from "@/components/form-fields";
import { StatusBadge } from "@/components/status-badge";
import { ConfirmAction } from "@/components/confirm-action";
import { Section } from "@/components/section";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { addLink, uploadDocument, withdrawDocument, type ParentType } from "@/app/(app)/documents/actions";
import { requireUser } from "@/lib/auth/current-user";
import { hasAnyRole, UPLOAD_CLASS_ROLES } from "@/lib/auth/permissions";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

const COLUMN: Record<ParentType, `${ParentType}_id`> = {
  vendor: "vendor_id",
  project: "project_id",
  requirement: "requirement_id",
  quotation: "quotation_id",
  activity: "activity_id",
  purchase_request: "purchase_request_id",
  purchase_order: "purchase_order_id",
  invoice: "invoice_id",
  payment: "payment_id",
  shipment: "shipment_id",
  goods_receipt: "goods_receipt_id",
  asset: "asset_id",
  license: "license_id",
  product: "product_id",
  nda: "nda_id",
  initiative: "initiative_id",
};

function size(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Files attached to one record. Each role sees only the access classes it may read (RLS). */
export async function DocumentsPanel({
  parentType,
  parentId,
  pagePath,
  canAttach,
  variant = "section",
  addClasses = [],
  withdrawClasses = [],
}: {
  parentType: ParentType;
  parentId: string;
  pagePath: string;
  canAttach: boolean;
  variant?: "card" | "section";
  /** Access classes this viewer may add here beyond their role, because the record grants it (an initiative's team adds technical files). */
  addClasses?: string[];
  /** Access classes this viewer may withdraw here whoever added them (an initiative's owners). */
  withdrawClasses?: string[];
}) {
  const user = await requireUser();
  const supabase = await createClient();
  const [{ data: docs }, { data: types }] = await Promise.all([
    supabase
      .from("documents")
      .select("id, file_name, mime_type, file_size, url, access_class, created_at, created_by, document_types(name), uploader:profiles!documents_created_by_fkey(full_name)")
      .eq(COLUMN[parentType], parentId)
      .eq("status", "active")
      .neq("document_type", "photo") // shown by PhotosPanel
      .order("created_at", { ascending: false }),
    supabase.from("document_types").select("code, name, default_access_class").order("name"),
  ]);
  const mayAdd = (c: string) => addClasses.includes(c) || hasAnyRole(user.roles, UPLOAD_CLASS_ROLES[c] ?? []);
  const uploadable = (types ?? []).filter((t) => t.code !== "photo" && t.code !== "link" && mayAdd(t.default_access_class));
  const linkClasses = Object.keys(UPLOAD_CLASS_ROLES).filter(mayAdd);
  const isProcurement = user.roles.includes("procurement");
  const isLegal = user.roles.includes("legal");

  const body = (
      <>
        {!docs?.length ? (
          <p className="text-sm text-muted-foreground">No documents you can see yet.</p>
        ) : (
          <ul className="divide-y text-sm">
            {docs.map((d) => {
              const canWithdraw =
                (d.access_class === "legal" ? isLegal : isProcurement) ||
                (d.created_by === user.id && ["general", "technical", "logistics"].includes(d.access_class)) ||
                withdrawClasses.includes(d.access_class);
              return (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    {d.url ? (
                      <a href={d.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
                        <Link2 aria-hidden className="size-4 shrink-0" />
                        <span className="break-all">{d.file_name}</span>
                        <ExternalLink aria-hidden className="size-3.5 shrink-0" />
                        <span className="sr-only">(opens in a new tab)</span>
                      </a>
                    ) : (
                      <DocumentLink id={d.id} fileName={d.file_name} mimeType={d.mime_type ?? ""} className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
                        <FileText className="size-4 shrink-0" />
                        <span className="break-all">{d.file_name}</span>
                      </DocumentLink>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {d.document_types?.name} · {d.url ? new URL(d.url).hostname : size(d.file_size ?? 0)} · {d.uploader?.full_name ?? "—"} · {formatDateTime(d.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {d.access_class !== "general" && <StatusBadge tone="neutral">{d.access_class}</StatusBadge>}
                    {canWithdraw && (
                      <ConfirmAction
                        size="sm"
                        trigger="Withdraw…"
                        title={`Withdraw ${d.file_name}?`}
                        consequence="It no longer shows on this record. The file is kept, marked withdrawn with your name and reason."
                        confirmLabel="Withdraw document"
                        action={withdrawDocument.bind(null, d.id, pagePath)}
                      >
                        <Input name="reason" placeholder="Reason" required aria-label="Reason for withdrawing" />
                      </ConfirmAction>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {canAttach && uploadable.length > 0 && (
          <ActionForm action={uploadDocument.bind(null, parentType, parentId, pagePath)} submitLabel="Upload" submitIcon={<ACTION_ICONS.upload />} submitVariant="outline" resetOnSuccess className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-[14rem_1fr]">
              <NativeSelect name="document_type" options={uploadable.map((t) => ({ value: t.code, label: t.name }))} placeholder="Document type" aria-label="Document type" required />
              <Input type="file" name="file" required aria-label="File" accept=".pdf,.jpg,.jpeg,.png,.webp,.xlsx,.xls,.docx,.doc,.csv,.zip" />
            </div>
          </ActionForm>
        )}
        {canAttach && linkClasses.length > 0 && (
          <details className="mt-3 rounded-md border px-4 py-3">
            <summary className="flex cursor-pointer items-center gap-1.5 text-sm font-medium"><ChevronRight className="size-4 shrink-0 text-muted-foreground" />Add a link</summary>
            <ActionForm action={addLink.bind(null, parentType, parentId, pagePath)} submitLabel="Add link" submitVariant="outline" resetOnSuccess className="mt-3 grid gap-3 text-sm">
              <Field label="Link" name="url" inputMode="url" placeholder="https://docs.google.com/…" required />
              <Field label="Title (optional)" name="title" placeholder="Price comparison sheet" maxLength={200} />
              {linkClasses.length > 1 ? (
                <SelectField label="Visible to" name="access_class" options={linkClasses.map((c) => ({ value: c, label: c === "general" ? "Everyone who can see this record" : `${c[0].toUpperCase()}${c.slice(1)} access only` }))} />
              ) : (
                <input type="hidden" name="access_class" value={linkClasses[0]} />
              )}
            </ActionForm>
          </details>
        )}
      </>
  );
  if (variant === "section") return <Section title="Documents" count={docs?.length ?? 0}>{body}</Section>;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Documents</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">{body}</CardContent>
    </Card>
  );
}
