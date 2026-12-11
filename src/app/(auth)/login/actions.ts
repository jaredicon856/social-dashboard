"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FIXTURES } from "@/lib/fixtures-flag";

/** Email + password sign-in. Same gate as Google: the email must be on the allowlist. */
export async function signInWithPassword(_prev: { error?: string } | undefined, form: FormData): Promise<{ error?: string }> {
  if (FIXTURES) return { error: "Sign-in is off in demo mode." };
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  const sb = await createClient();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return { error: "That email and password don't match." };

  const { data: allowed } = await sb.rpc("social_is_allowed");
  if (allowed !== true) {
    await sb.auth.signOut();
    redirect("/not-authorized");
  }
  redirect("/");
}
