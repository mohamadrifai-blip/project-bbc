import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function signOut(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const notice = request.nextUrl.searchParams.get("reason") === "inactive" ? "inactive" : "signedout";
  return NextResponse.redirect(new URL(`/login?notice=${notice}`, request.url), { status: 303 });
}

// GET is used only for the forced sign-out of a deactivated user; the menu posts.
export const GET = signOut;
export const POST = signOut;
