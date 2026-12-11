"use client";

import { useState, useTransition } from "react";
import { updatePassword } from "@/lib/actions";
import { Card, SectionTitle, btn, field } from "./ui";

export function PasswordPanel({ readOnly }: { readOnly: boolean }) {
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <section className="mt-8">
      <SectionTitle>Your password</SectionTitle>
      <Card className="p-4 md:p-5">
        <p className="text-sm text-muted mb-3">Set a password to sign in with your email as well as Google. Use at least 10 characters.</p>
        <form className="flex flex-col gap-3 sm:flex-row" onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await updatePassword(pw);
            setMsg(r.ok ? { ok: true, text: "Password saved." } : { ok: false, text: r.error ?? "Couldn't save it." });
            if (r.ok) setPw("");
          });
        }}>
          <input type="password" autoComplete="new-password" required minLength={10} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password" className={field + " sm:max-w-xs"} />
          <button disabled={pending || readOnly || pw.length < 10} className={btn.primary}>{readOnly ? "Demo is read-only" : pending ? "Saving…" : "Save password"}</button>
        </form>
        {msg && <p role="status" className={msg.ok ? "mt-3 text-sm text-[#216a2c]" : "mt-3 text-sm text-hot"}>{msg.text}</p>}
      </Card>
    </section>
  );
}
