"use client";

import { useState, useTransition } from "react";
import { setEpisodeDate } from "@/lib/actions";
import { btn, field } from "./ui";

export function EpisodeDate({ castId, date, readOnly }: { castId: string; date: string | null; readOnly: boolean }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(date ?? "");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  if (readOnly) return null;
  return open ? (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <input type="date" value={v} onChange={(e) => setV(e.target.value)} className={`${field} !w-auto bg-white text-ink`} aria-label="New episode date" />
      <button disabled={pending || !v || v === date} className={`${btn.small} !bg-white !text-accent`} onClick={() => start(async () => { const r = await setEpisodeDate(castId, v); setMsg(r.error ?? (r.ok ? "Updated." : "")); setOpen(false); })}>{date ? "Move plan" : "Save date"}</button>
      <button className="text-sm text-white/80 underline" onClick={() => setOpen(false)}>Cancel</button>
      {date && <p className="basis-full text-xs text-white/75">Posts you moved by hand keep their date. Everything else shifts with the episode.</p>}
    </div>
  ) : (
    <div className="mt-3 flex items-center gap-3">
      <button onClick={() => setOpen(true)} className="rounded-lg bg-white/15 px-3 h-9 text-[13px] font-semibold hover:bg-white/25">{date ? "Change date" : "Set episode date"}</button>
      {msg && <span role="status" className="text-sm text-white/85">{msg}</span>}
    </div>
  );
}
