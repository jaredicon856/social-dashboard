"use client";

import { useEffect, useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { createContentType, deleteContentType, renameContentType } from "@/lib/actions";
import type { ContentTypeRow } from "@/lib/types";
import { Card, btn, field } from "./ui";

/** The shared list behind the purple pill on each post. Renaming updates every post and template that uses the type. */
export function ContentTypePanel({ types, usage, readOnly }: { types: ContentTypeRow[]; usage: Record<string, number>; readOnly: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 4000); return () => clearTimeout(t); }, [msg]);
  const [name, setName] = useState("");
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, ok: string, after?: () => void) =>
    start(async () => { const r = await fn(); setMsg(r.ok ? ok : r.error ?? "Couldn't save."); if (r.ok) after?.(); });

  return (
    <Card className="p-5">
      <h2 className="display text-xl font-semibold mb-1">Post types</h2>
      <p className="text-sm text-muted mb-4">The purple pill on each post (content types), such as Release trailer or Mini trailer. Posts and template steps pick from this list. You can also create a new type from inside a post or a step.</p>
      {msg && <p role="status" className="mb-3 rounded-xl bg-accent-soft px-4 py-2.5 text-sm font-medium text-accent">{msg}</p>}
      <ul className="space-y-2 mb-4">
        {types.map((t) => <TypeRow key={`${t.id}:${t.name}`} t={t} used={usage[t.name] ?? 0} readOnly={readOnly || pending}
          onRename={(n) => run(() => renameContentType(t.id, n), "Renamed everywhere it is used.")}
          onDelete={() => run(() => deleteContentType(t.id), "Type removed.")} />)}
        {types.length === 0 && <li className="text-sm text-muted">No types yet.</li>}
      </ul>
      {!readOnly && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); run(() => createContentType(name), "Type added.", () => setName("")); }}>
          <input aria-label="New content type" placeholder="New type, e.g. Behind the scenes" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className={field} />
          <button disabled={pending || !name.trim()} className={btn.primary}><Plus size={16} /> Add type</button>
        </form>
      )}
    </Card>
  );
}

function TypeRow({ t, used, readOnly, onRename, onDelete }: { t: ContentTypeRow; used: number; readOnly: boolean; onRename: (n: string) => void; onDelete: () => void }) {
  const [name, setName] = useState(t.name);
  const [ask, setAsk] = useState(false);
  const dirty = name.trim() !== t.name;
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface2 p-2.5">
      <input aria-label={`Rename ${t.name}`} value={name} maxLength={60} disabled={readOnly} onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && dirty) onRename(name); }} className={`${field} min-w-0 flex-1 basis-48`} />
      <span className="text-xs text-muted tabular-nums">{used === 0 ? "Not used" : `${used} in use`}</span>
      <button disabled={readOnly || !dirty} onClick={() => onRename(name)} className={btn.small}>Save</button>
      {ask ? (
        <span className="flex items-center gap-1.5">
          <span className="text-xs text-muted">Remove?</span>
          <button disabled={readOnly} onClick={() => { setAsk(false); onDelete(); }} className="h-9 rounded-lg bg-hot px-3 text-[13px] font-bold text-white">Remove</button>
          <button onClick={() => setAsk(false)} className={btn.small}>Keep</button>
        </span>
      ) : <button disabled={readOnly} onClick={() => setAsk(true)} className={btn.small} aria-label={`Remove ${t.name}`}><Trash2 size={14} /></button>}
    </li>
  );
}
