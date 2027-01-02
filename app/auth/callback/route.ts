import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safePath } from "@/lib/constants";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const next = request.nextUrl.searchParams.get("next");
      // Someone confirming a brand new account starts with the welcome guide.
      const isNew = Date.now() - Date.parse(data.user.created_at) < 86_400_000;
      return NextResponse.redirect(new URL(!next && isNew ? "/welcome" : safePath(next), request.url));
    }
  }
  return NextResponse.redirect(new URL("/login?confirm=failed", request.url));
}
