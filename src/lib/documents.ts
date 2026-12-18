import "server-only";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

export type ParentType =
  | "vendor" | "project" | "requirement" | "quotation" | "activity" | "purchase_request" | "purchase_order" | "invoice" | "payment"
  | "shipment" | "goods_receipt" | "asset" | "license" | "product" | "nda" | "initiative";

const MAX_BYTES = 25 * 1024 * 1024;

/**
 * Reserve a path (the database checks the role, class and parent), upload as the user
 * (storage policy), then confirm. Returns the new document's id.
 */
export async function storeDocument(
  parentType: ParentType,
  parentId: string,
  documentType: string,
  file: FormDataEntryValue | null,
): Promise<{ id: string } | ActionResult> {
  if (!(file instanceof File) || file.size === 0) return fail("Choose a file.");
  if (file.size > MAX_BYTES) return fail("The file is larger than 25 MB.");
  if (!documentType) return fail("Choose a document type.");

  const supabase = await createClient();
  const { data: reserved, error } = await supabase
    .rpc("create_document_upload", {
      p_parent_type: parentType,
      p_parent_id: parentId,
      p_document_type: documentType,
      p_file_name: file.name,
      p_mime_type: file.type || "application/octet-stream",
      p_file_size: file.size,
    })
    .single();
  if (error) {
    return fail(error.code === "23514" ? { code: "23514", message: "This file type is not allowed. Use PDF, an image, Word, Excel, CSV or ZIP." } : error);
  }
  const { error: uploadError } = await supabase.storage
    .from("documents")
    .upload(reserved.storage_path, file, { contentType: file.type, upsert: false });
  if (uploadError) return fail("The file could not be uploaded. Try again.");
  const { error: confirmError } = await supabase.rpc("confirm_document_upload", { p_document_id: reserved.document_id });
  if (confirmError) return fail(confirmError);
  return { id: reserved.document_id };
}
