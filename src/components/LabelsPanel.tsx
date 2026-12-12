"use client";

import { useEffect, useState, useTransition } from "react";
import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { renamePhase, saveLabels } from "@/lib/actions";
import { DEFAULT_LABELS, type KindKey, type Labels } from "@/lib/labels";
import { Card, btn, field } from "./ui";

const colorInput = "h-11 w-14 shrink-0 cursor-pointer rounded-xl border border-line bg-surface p-1";

/** Rename the labels the team sees and pick their colors. What is stored on posts never changes. */
export function LabelsPanel({ labels, readOnly }: { labels: Labels; readOnly: boolean }) {
  const [l, setL] = useState<Labels>(labels);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  // Confirmations fade on their own.
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 4000); return () => clearTimeout(t); }, [msg]);
  const [orig] = useState(labels.phases.map((p) => p.name));

  const dirty = JSON.stringify(l) !== JSON.stringify(labels);
  const group = <K extends "mix" | "goal" | "placement" | "itemKind">(k: K, key: keyof Labels[K] & string, v: string) => setL((s) => ({ ...s, [k]: { ...s[k], [key]: v } }));

  function save() {
    start(async () => {
      // A renamed phase has to change on every template step and post that uses it.
      for (let i = 0; i < orig.length; i++) {
        const now = l.phases[i]?.name;
        if (now && now !== orig[i] && l.phases.length === labels.phases.length) await renamePhase(orig[i], now);
      }
      const r = await saveLabels(l);
      setMsg(r.ok ? "Saved. Every screen now uses these names." : r.error ?? "Couldn't save.");
    });
  }

  return (
    <Card className="p-5">
      <h2 className="display text-xl font-semibold mb-1">Labels and colors</h2>
      <p className="text-sm text-muted mb-5">Rename how posts, types and phases appear everywhere in the app, and choose their colors. Plans and templates keep working.</p>

      <h3 className="label">Kinds of post</h3>
      <ul className="mb-5 space-y-2">
        {(Object.keys(l.kinds) as KindKey[]).map((k) => (
          <li key={k} className="flex items-center gap-2">
            <input type="color" aria-label={`${l.kinds[k].label} color`} value={l.kinds[k].color.startsWith("#") ? l.kinds[k].color : "#8c8a99"} disabled={readOnly}
              onChange={(e) => setL((s) => ({ ...s, kinds: { ...s.kinds, [k]: { ...s.kinds[k], color: e.target.value } } }))} className={colorInput} />
            <input aria-label={`Name for ${DEFAULT_LABELS.kinds[k].label}`} value={l.kinds[k].label} disabled={readOnly}
              onChange={(e) => setL((s) => ({ ...s, kinds: { ...s.kinds, [k]: { ...s.kinds[k], label: e.target.value } } }))} className={field} />
          </li>
        ))}
      </ul>

      <div className="grid gap-5 sm:grid-cols-3">
        {([["mix", "Content type"], ["goal", "Goal"], ["placement", "Placement"]] as const).map(([k, title]) => (
          <div key={k}>
            <h3 className="label">{title}</h3>
            <ul className="space-y-2">
              {Object.keys(l[k]).map((key) => (
                <li key={key}><input aria-label={`Name for ${key}`} value={(l[k] as Record<string, string>)[key]} disabled={readOnly} onChange={(e) => group(k, key as never, e.target.value)} className={field} /></li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <h3 className="label mt-5">Plan items</h3>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block"><span className="sr-only">Name for a post</span><input value={l.itemKind.post} disabled={readOnly} onChange={(e) => group("itemKind", "post", e.target.value)} className={field} /></label>
        <label className="block"><span className="sr-only">Name for an internal task</span><input value={l.itemKind.task} disabled={readOnly} onChange={(e) => group("itemKind", "task", e.target.value)} className={field} /></label>
      </div>

      <h3 className="label mt-5">Phases</h3>
      <ul className="space-y-2">
        {l.phases.map((p, i) => (
          <li key={i} className="flex items-center gap-2">
            <input type="color" aria-label={`${p.name} color`} value={p.color.startsWith("#") ? p.color : "#8c8a99"} disabled={readOnly}
              onChange={(e) => setL((s) => ({ ...s, phases: s.phases.map((x, j) => (j === i ? { ...x, color: e.target.value } : x)) }))} className={colorInput} />
            <input aria-label={`Phase ${i + 1} name`} value={p.name} disabled={readOnly}
              onChange={(e) => setL((s) => ({ ...s, phases: s.phases.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) }))} className={field} />
            {!readOnly && <button type="button" aria-label={`Remove ${p.name}`} onClick={() => setL((s) => ({ ...s, phases: s.phases.filter((_, j) => j !== i) }))} className="grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-black/5 hover:text-hot"><Trash2 size={17} /></button>}
          </li>
        ))}
      </ul>
      {!readOnly && <button type="button" onClick={() => setL((s) => ({ ...s, phases: [...s.phases, { name: "New phase", color: "#8c867a" }] }))} className={`${btn.small} mt-2`}><Plus size={14} /> Add a phase</button>}
      <p className="mt-2 text-xs text-muted">Renaming a phase renames it on every template step and post. Removing one only takes it off this list.</p>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button disabled={pending || readOnly || !dirty} onClick={save} className={btn.ink}>{pending ? "Saving…" : "Save labels"}</button>
        <button disabled={pending || readOnly} onClick={() => setL(DEFAULT_LABELS)} className={btn.small}><RotateCcw size={14} /> Back to the originals</button>
        {msg && <span role="status" className="text-sm text-accent font-medium">{msg}</span>}
      </div>
    </Card>
  );
}
