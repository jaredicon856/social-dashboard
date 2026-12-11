"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function GoogleButton() {
  const [busy, setBusy] = useState(false);
  return (
    <button
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await createClient().auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: `${location.origin}/auth/callback`, queryParams: { prompt: "select_account" } },
        });
      }}
      className="w-full h-13 min-h-[52px] rounded-2xl bg-ink text-white font-semibold text-[15px] flex items-center justify-center gap-3 active:scale-[.99] transition disabled:opacity-60"
    >
      <span aria-hidden className="grid place-items-center size-6 rounded-full bg-white text-ink text-[13px] font-bold">G</span>
      {busy ? "Opening Google…" : "Continue with Google"}
    </button>
  );
}
