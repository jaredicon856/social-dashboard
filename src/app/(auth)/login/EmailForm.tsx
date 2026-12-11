"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { signInWithPassword } from "./actions";

const input = "w-full h-[52px] rounded-2xl border border-line bg-white/90 px-4 text-[15px] outline-none focus:border-accent focus:ring-4 focus:ring-accent/10";

export function EmailForm() {
  const [state, action, pending] = useActionState(signInWithPassword, undefined);
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="space-y-3">
      <label className="block">
        <span className="label">Email</span>
        <input name="email" type="email" required autoComplete="email" inputMode="email" placeholder="you@projecticon.io" className={input} />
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
      <button disabled={pending} className="h-[52px] w-full rounded-2xl border border-ink/15 bg-white text-[15px] font-bold text-ink transition active:scale-[.99] hover:border-ink/40 disabled:opacity-60">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
