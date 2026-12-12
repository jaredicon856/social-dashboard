"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { deleteHashtagSet, saveHashtagSet, updateSetting } from "@/lib/actions";
import type { HashtagSetRow } from "@/lib/types";
import { Card, btn, field } from "./ui";

/** Saved hashtag sets. A post picks one, or falls back to the default. */
export function HashtagPanel({ sets, defaultId, readOnly }: { sets: HashtagSetRow[]; defaultId: string | null; readOnly: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  // Confirmations fade on their own.
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 4000); return () => clearTimeout(t); }, [msg]);
  const [name, setName] = useState("");
  const [tags, setTags] = useState("");
  const parse = (v: string) => v.split(/[\s,]+/).filter(Boolean);
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, ok: string) => start(async () => { const r = await fn(); setMsg(r.ok ? ok : r.error ?? "Couldn't save."); });

  return (
    <Card className="p-5">
      <h2 className="display text-xl font-semibold mb-1">Hashtag sets</h2>
      <p className="text-sm text-muted mb-4">Save the groups of hashtags you reuse. Every post needs one before it can go for approval. Until you save a set, the check doesn&apos;t ask for one.</p>
      {msg && <p role="status" className="mb-3 rounded-xl bg-accent-soft px-4 py-2.5 text-sm font-medium text-accent">{msg}</p>}
      <ul className="space-y-3 mb-4">
        {sets.map((s) => <SetRow key={s.id} set={s} isDefault={defaultId === s.id} readOnly={readOnly || pending}
          onSave={(n, t) => run(() => saveHashtagSet({ id: s.id, name: n, tags: parse(t) }), "Set saved.")}
          onDelete={() => run(() => deleteHashtagSet(s.id), "Set deleted.")}
          onDefault={() => run(() => updateSetting("default_hashtag_set_id", defaultId === s.id ? null : s.id), defaultId === s.id ? "No default set." : "Default set chosen.")} />)}
        {sets.length === 0 && <li className="text-sm text-muted">No sets yet.</li>}
      </ul>
      {!readOnly && (
        <form className="grid gap-2 sm:grid-cols-[200px_1fr_auto]" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await saveHashtagSet({ name, tags: parse(tags) }); setMsg(r.ok ? "Set added." : r.error ?? "Couldn't add it."); if (r.ok) { setName(""); setTags(""); } }); }}>
          <input aria-label="Set name" placeholder="Set name" value={name} onChange={(e) => setName(e.target.value)} className={field} />
          <input aria-label="Hashtags" placeholder="#speakerisland #podcast #entrepreneur" value={tags} onChange={(e) => setTags(e.target.value)} className={field} />
          <button disabled={pending} className={btn.primary}><Plus size={16} /> Add set</button>
        </form>
      )}
    </Card>
  );
}

function SetRow({ set, isDefault, readOnly, onSave, onDelete, onDefault }: { set: HashtagSetRow; isDefault: boolean; readOnly: boolean; onSave: (n: string, t: string) => void; onDelete: () => void; onDefault: () => void }) {
  const [name, setName] = useState(set.name);
  const [tags, setTags] = useState(set.tags.join(" "));
  const [ask, setAsk] = useState(false);
  const dirty = name !== set.name || tags !== set.tags.join(" ");
  return (
    <li className="rounded-2xl border border-line bg-surface2 p-3">
      <div className="grid gap-2 sm:grid-cols-[200px_1fr]">
        <input aria-label="Set name" value={name} disabled={readOnly} onChange={(e) => setName(e.target.value)} className={field} />
        <textarea aria-label="Hashtags" rows={2} value={tags} disabled={readOnly} onChange={(e) => setTags(e.target.value)} className={field} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button disabled={readOnly || !dirty} onClick={() => onSave(name, tags)} className={btn.small}>Save</button>
        <button disabled={readOnly} onClick={onDefault} aria-pressed={isDefault} className={btn.small}>{isDefault ? <><Check size={14} /> Default</> : "Make default"}</button>
        {ask ? (
          <span className="ml-auto flex items-center gap-1.5">
            <span className="text-xs text-muted">Delete this set?</span>
            <button disabled={readOnly} onClick={onDelete} className="h-9 rounded-lg bg-hot px-3 text-[13px] font-bold text-white">Delete</button>
            <button onClick={() => setAsk(false)} className={btn.small}>Keep</button>
          </span>
        ) : <button disabled={readOnly} onClick={() => setAsk(true)} className={`${btn.small} ml-auto`} aria-label={`Delete ${set.name}`}><Trash2 size={14} /></button>}
      </div>
    </li>
  );
}
