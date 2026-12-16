"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/current-user";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

export type ParentType = "vendor" | "project" | "requirement" | "quotation" | "activity";

const MAX_BYTES = 25 * 1024 * 1024;

const uploadSchema = z.object({ document_type: z.string().min(1, "Choose a document type.") });

/** Reserve a path (DB checks the role and parent), upload as the user (storage policy), then confirm. */
export async function uploadDocument(
  parentType: ParentType,
  parentId: string,
  pagePath: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  await requireUser();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("Choose a file.");
  if (file.size > MAX_BYTES) return fail("The file is larger than 25 MB.");
  const parsed = uploadSchema.safeParse({ document_type: formData.get("document_type") });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");

  const supabase = await createClient();
  const { data: reserved, error } = await supabase
    .rpc("create_document_upload", {
      p_parent_type: parentType,
      p_parent_id: parentId,
      p_document_type: parsed.data.document_type,
      p_file_name: file.name,
      p_mime_type: file.type || "application/octet-stream",
      p_file_size: file.size,
    })
    .single();
  if (error) return fail(error.code === "23514" ? { code: "23514", message: "This file type is not allowed. Use PDF, an image, Word, Excel, CSV or ZIP." } : error);

  const { error: uploadError } = await supabase.storage
    .from("documents")
    .upload(reserved.storage_path, file, { contentType: file.type, upsert: false });
  if (uploadError) return fail("The file could not be uploaded. Try again.");

  const { error: confirmError } = await supabase.rpc("confirm_document_upload", { p_document_id: reserved.document_id });
  if (confirmError) return fail(confirmError);

  revalidatePath(pagePath);
  return { ok: true, message: `${file.name} uploaded.` };
}

export async function withdrawDocument(id: string, pagePath: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("withdraw_document", { p_id: id, p_reason: String(formData.get("reason") ?? "") });
  if (error) return fail(error);
  revalidatePath(pagePath);
  return { ok: true, message: "Withdrawn." };
}
