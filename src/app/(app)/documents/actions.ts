"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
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

const linkSchema = z.object({
  // People paste "docs.google.com/…" as often as the full address.
  url: z.preprocess(
    (v) => (typeof v === "string" && v.trim() && !/^[a-z][a-z0-9+.-]*:/i.test(v.trim()) ? `https://${v.trim()}` : v),
    z.url({ protocol: /^https?$/, hostname: z.regexes.domain, error: "Enter a web address, like https://docs.google.com/…" }).max(2000, "This link is too long."),
  ),
  title: z.string().trim().max(200, "Use up to 200 characters for the title."),
  access_class: z.string(),
});

export async function addLink(parentType: ParentType, parentId: string, pagePath: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireUser();
  const parsed = linkSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the link.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_document_link", {
    p_parent_type: parentType,
    p_parent_id: parentId,
    p_access_class: parsed.data.access_class,
    p_title: parsed.data.title || new URL(parsed.data.url).hostname,
    p_url: parsed.data.url,
  });
  if (error) return fail(error);
  revalidatePath(pagePath);
  return { ok: true, message: "Link added." };
}
