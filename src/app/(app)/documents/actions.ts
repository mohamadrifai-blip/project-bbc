"use server";

import { revalidatePath } from "next/cache";
import { storeDocument, type ParentType } from "@/lib/documents";
import { requireUser } from "@/lib/auth/current-user";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

export type { ParentType } from "@/lib/documents";

export async function uploadDocument(
  parentType: ParentType,
  parentId: string,
  pagePath: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  await requireUser();
  const stored = await storeDocument(parentType, parentId, String(formData.get("document_type") ?? ""), formData.get("file"));
  if (!("id" in stored)) return stored;
  revalidatePath(pagePath);
  return { ok: true, message: `${(formData.get("file") as File).name} uploaded.` };
}

export async function withdrawDocument(id: string, pagePath: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("withdraw_document", { p_id: id, p_reason: String(formData.get("reason") ?? "") });
  if (error) return fail(error);
  revalidatePath(pagePath);
  return { ok: true, message: "Withdrawn." };
}
