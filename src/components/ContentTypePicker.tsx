"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { createContentType } from "@/lib/actions";
import { useContentTypes } from "./LabelsContext";
import { btn, field } from "./ui";

const NEW = "__new__";

/** Pick a saved content type, or create one on the spot. A new type is saved to the shared list. */
export function ContentTypePicker({ value, onChange, disabled, readOnly }: { value: string; onChange: (v: string) => void; disabled?: boolean; readOnly?: boolean }) {
  const types = useContentTypes();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // A value saved before the list existed still shows, so opening a post never blanks it.
  const options = value && !types.includes(value) ? [value, ...types] : types;

  const create = () => start(async () => {
    if (readOnly) { setErr("Demo data. Changes are not saved."); return; }
    const r = await createContentType(draft);
    if (!r.ok || !r.name) { setErr(r.error ?? "Couldn't save it."); return; }
    setErr(null); setAdding(false); setDraft(""); onChange(r.name);
  });

  if (adding) {
    return (
      <div>
        <div className="flex gap-2">
          <input autoFocus aria-label="New content type" value={draft} maxLength={60} placeholder="New type, e.g. Behind the scenes" onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); create(); } if (e.key === "Escape") setAdding(false); }} className={field} />
          <button type="button" disabled={pending || !draft.trim()} onClick={create} className={btn.small}><Plus size={14} /> Add</button>
          <button type="button" onClick={() => { setAdding(false); setErr(null); }} className={btn.small}>Cancel</button>
        </div>
        {err && <p role="alert" className="mt-1 text-xs font-medium text-hot">{err}</p>}
      </div>
    );
  }
  return (
    <select value={value} disabled={disabled} onChange={(e) => (e.target.value === NEW ? setAdding(true) : onChange(e.target.value))} className={field}>
      <option value="">None</option>
      {options.map((t) => <option key={t} value={t}>{t}</option>)}
      {!disabled && <option value={NEW}>+ Create a new type…</option>}
    </select>
  );
}
