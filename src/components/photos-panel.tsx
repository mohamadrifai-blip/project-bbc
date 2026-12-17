import { ACTION_ICONS } from "@/components/icons";
import { ActionForm } from "@/components/action-form";
import { ConfirmAction } from "@/components/confirm-action";
import { DocumentLink } from "@/components/document-link";
import { Section } from "@/components/section";
import { Input } from "@/components/ui/input";
import { uploadDocument, withdrawDocument } from "@/app/(app)/documents/actions";
import { requireUser } from "@/lib/auth/current-user";
import { createClient } from "@/lib/supabase/server";

/** Photos of one asset or product: documents of type "photo", newest first. */
export async function PhotosPanel({
  parentType,
  parentId,
  pagePath,
  canAttach,
}: {
  parentType: "asset" | "product";
  parentId: string;
  pagePath: string;
  canAttach: boolean;
}) {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: photos } = await supabase
    .from("documents")
    .select("id, file_name, mime_type, created_by")
    .eq(`${parentType}_id`, parentId)
    .eq("document_type", "photo")
    .eq("status", "active")
    .order("created_at", { ascending: false });
  const isProcurement = user.roles.includes("procurement");

  return (
    <Section title="Photos" count={photos?.length ?? 0}>
      {!photos?.length ? (
        <p className="text-sm text-muted-foreground">No photos yet.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((p) => (
            <li key={p.id} className="grid content-start justify-items-start gap-1.5">
              <DocumentLink id={p.id} fileName={p.file_name} mimeType={p.mime_type ?? ""} className="w-full overflow-hidden rounded-md border bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL behind a permission check */}
                <img src={`/documents/${p.id}?view=1`} alt={p.file_name} loading="lazy" className="aspect-square w-full object-cover" />
              </DocumentLink>
              {(isProcurement || p.created_by === user.id) && (
                <ConfirmAction
                  size="sm"
                  trigger="Remove…"
                  title={`Remove ${p.file_name}?`}
                  consequence="It no longer shows on this record. The file is kept, marked withdrawn with your name and reason."
                  confirmLabel="Remove photo"
                  action={withdrawDocument.bind(null, p.id, pagePath)}
                >
                  <Input name="reason" placeholder="Reason" required aria-label="Reason for removing" />
                </ConfirmAction>
              )}
            </li>
          ))}
        </ul>
      )}
      {canAttach && (
        <ActionForm action={uploadDocument.bind(null, parentType, parentId, pagePath)} submitLabel="Add photo" submitIcon={<ACTION_ICONS.upload />} submitVariant="outline" resetOnSuccess className="mt-4 grid gap-3">
          <input type="hidden" name="document_type" value="photo" />
          <Input type="file" name="file" required aria-label="Photo" accept=".jpg,.jpeg,.png,.webp" />
        </ActionForm>
      )}
    </Section>
  );
}
