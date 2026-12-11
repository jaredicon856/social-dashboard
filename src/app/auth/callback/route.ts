import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const origin = url.origin;
  if (!code) return NextResponse.redirect(`${origin}/login?error=1`);
  const sb = await createClient();
  const { error } = await sb.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(`${origin}/login?error=1`);
  // The allowlist is the gate. Anyone else is signed straight back out.
  const { data: allowed } = await sb.rpc("social_is_allowed");
  if (allowed !== true) {
    await sb.auth.signOut();
    return NextResponse.redirect(`${origin}/not-authorized`);
  }
  return NextResponse.redirect(`${origin}/`);
}
