import { FileText } from "lucide-react";
import { ACTION_ICONS } from "@/components/icons";
import { DocumentLink } from "@/components/document-link";
import { ActionForm } from "@/components/action-form";
import { NativeSelect } from "@/components/form-fields";
import { StatusBadge } from "@/components/status-badge";
import { ConfirmAction } from "@/components/confirm-action";
import { Section } from "@/components/section";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { uploadDocument, withdrawDocument, type ParentType } from "@/app/(app)/documents/actions";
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
}: {
  parentType: ParentType;
  parentId: string;
  pagePath: string;
  canAttach: boolean;
  variant?: "card" | "section";
}) {
  const user = await requireUser();
  const supabase = await createClient();
  const [{ data: docs }, { data: types }] = await Promise.all([
    supabase
      .from("documents")
      .select("id, file_name, mime_type, file_size, access_class, created_at, created_by, document_types(name), uploader:profiles!documents_created_by_fkey(full_name)")
      .eq(COLUMN[parentType], parentId)
      .eq("status", "active")
      .neq("document_type", "photo") // shown by PhotosPanel
      .order("created_at", { ascending: false }),
    supabase.from("document_types").select("code, name, default_access_class").order("name"),
  ]);
  const uploadable = (types ?? []).filter((t) => t.code !== "photo" && hasAnyRole(user.roles, UPLOAD_CLASS_ROLES[t.default_access_class] ?? []));
  const isProcurement = user.roles.includes("procurement");

  const body = (
      <>
        {!docs?.length ? (
          <p className="text-sm text-muted-foreground">No documents you can see yet.</p>
        ) : (
          <ul className="divide-y text-sm">
            {docs.map((d) => {
              const canWithdraw = isProcurement || (d.created_by === user.id && ["general", "technical", "logistics"].includes(d.access_class));
              return (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <DocumentLink id={d.id} fileName={d.file_name} mimeType={d.mime_type} className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
                      <FileText className="size-4 shrink-0" />
                      <span className="break-all">{d.file_name}</span>
                    </DocumentLink>
                    <p className="text-xs text-muted-foreground">
                      {d.document_types?.name} · {size(d.file_size)} · {d.uploader?.full_name ?? "—"} · {formatDateTime(d.created_at)}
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
