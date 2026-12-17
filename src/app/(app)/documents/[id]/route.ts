import { NextResponse, type NextRequest } from "next/server";
import { isPreviewable } from "@/lib/preview";
import { createClient } from "@/lib/supabase/server";

/**
 * Download, or with ?view=1 an inline preview for types a browser can show. The user's own
 * client must be able to read the row (RLS), then gets a 60-second link.
 */
export async function GET(request: NextRequest, { params }: RouteContext<"/documents/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: doc } = await supabase.from("documents").select("storage_path, file_name, mime_type").eq("id", id).maybeSingle();
  if (!doc?.storage_path || !doc.mime_type) return new NextResponse("Not found", { status: 404 });

  const inline = request.nextUrl.searchParams.has("view") && isPreviewable(doc.mime_type);
  const { data, error } = await supabase.storage
    .from("documents")
    .createSignedUrl(doc.storage_path, 60, inline ? undefined : { download: doc.file_name });
  if (error || !data) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(data.signedUrl);
}
