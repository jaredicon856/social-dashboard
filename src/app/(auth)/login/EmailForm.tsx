"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, Mail } from "lucide-react";
import { signInWithPassword } from "./actions";

const input = "w-full h-[52px] rounded-2xl border border-line bg-white/90 px-4 text-[15px] outline-none focus:border-accent focus:ring-4 focus:ring-accent/10";

export function EmailForm() {
  const [state, action, pending] = useActionState(signInWithPassword, undefined);
  const [show, setShow] = useState(false);
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}
        className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[14px] font-bold text-ink/75 transition hover:bg-white/70 hover:text-ink">
        <Mail size={17} /> Sign in with email instead
      </button>
    );
  }
  return (
    <form action={action} className="mt-4 space-y-3 rounded-3xl border border-line bg-white/70 p-4 backdrop-blur">
      <label className="block">
        <span className="label">Email</span>
        <input name="email" type="email" required autoFocus autoComplete="email" inputMode="email" placeholder="you@projecticon.io" className={input} />
      </label>
      <label className="block">
        <span className="label">Password</span>
        <span className="relative block">
          <input name="password" type={show ? "text" : "password"} required autoComplete="current-password" className={input + " pr-12"} />
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}
            className="absolute right-1.5 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-xl text-muted hover:bg-black/5">
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </span>
      </label>
      {state?.error && <p role="alert" className="rounded-xl bg-hot-soft px-4 py-2.5 text-sm text-hot">{state.error}</p>}
      <button disabled={pending} className="h-[52px] w-full rounded-2xl bg-ink/90 text-white text-[15px] font-bold transition active:scale-[.99] hover:bg-ink disabled:opacity-60">
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <button type="button" onClick={() => setOpen(false)} className="w-full py-1 text-xs font-semibold text-muted hover:text-ink">Hide</button>
    </form>
  );
}
