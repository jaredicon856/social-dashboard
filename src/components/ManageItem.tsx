"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from "lucide-react";
import { createTemplate, deleteCohort, deleteSeason, deleteTemplate, renameCohort, renameSeason, renameTemplate, setTemplateActive } from "@/lib/actions";
import { Modal } from "./SeasonTools";
import { btn, field } from "./ui";

type Target = "season" | "cohort" | "template";
const LABEL: Record<Target, string> = { season: "season", cohort: "cohort", template: "template" };

export function ManageItem({ target, id, name, active, readOnly, backTo }: { target: Target; id: string; name: string; active?: boolean; readOnly: boolean; backTo?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(name);
  const [err, setErr] = useState<string | null>(null);
  const [armed, setArmed] = useState(false);
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) { setErr(r.error ?? "Something went wrong."); setArmed(false); return; }
      setErr(null); setOpen(false); setArmed(false); after?.();
    });

  const rename = () => run(() => (target === "season" ? renameSeason(id, value) : target === "cohort" ? renameCohort(id, value) : renameTemplate(id, value)));
  const remove = () => run(() => (target === "season" ? deleteSeason(id) : target === "cohort" ? deleteCohort(id) : deleteTemplate(id)), () => router.push(backTo ?? "/"));

  return (
    <Modal title={`Edit ${LABEL[target]}`} open={open} setOpen={(o) => { setOpen(o); if (o) { setValue(name); setErr(null); setArmed(false); } }}
      trigger={<button className={btn.small} aria-label={`Edit ${LABEL[target]}`}><Pencil size={14} /> Edit</button>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); rename(); }}>
        <label className="block"><span className="label">Name</span><input autoFocus required value={value} onChange={(e) => setValue(e.target.value)} className={field} /></label>
        <button disabled={pending || readOnly || value.trim() === name} className={clsx(btn.primary, "w-full h-12")}>{readOnly ? "Demo is read-only" : "Save name"}</button>
      </form>
      {err && <p role="alert" className="mt-3 rounded-xl bg-hot-soft px-4 py-2.5 text-sm text-hot">{err}</p>}
      <div className="mt-5 space-y-2 border-t border-line pt-4">
        {target === "template" && (
          <button disabled={pending || readOnly} onClick={() => run(() => setTemplateActive(id, !active))} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-line text-sm font-bold">
            {active === false ? <><ArchiveRestore size={16} /> Restore template</> : <><Archive size={16} /> Archive template</>}
          </button>
        )}
        <button disabled={pending || readOnly} onClick={() => (armed ? remove() : setArmed(true))}
          className={clsx("flex h-11 w-full items-center justify-center gap-2 rounded-xl border text-sm font-bold transition", armed ? "border-hot bg-hot text-white" : "border-line text-hot")}>
          <Trash2 size={16} /> {armed ? `Tap again to delete this ${LABEL[target]}` : `Delete ${LABEL[target]}`}
        </button>
        {target !== "template" && <p className="text-xs text-muted">Deleting also removes its plans and scheduled posts. It is blocked while cast members belong to it.</p>}
        {target === "template" && <p className="text-xs text-muted">Plans already built from this template keep their posts. A template that plans use can be archived but not deleted.</p>}
      </div>
    </Modal>
  );
}

export function NewTemplate({ templates, readOnly }: { templates: { id: string; name: string; kind: string }[]; readOnly: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"speaker_cycle" | "organic_week" | "cohort_reveal">("speaker_cycle");
  const [from, setFrom] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const sources = templates.filter((t) => t.kind === kind);
  return (
    <Modal title="New template" open={open} setOpen={setOpen} trigger={<button className={btn.primary}><Plus size={17} /> New template</button>}>
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await createTemplate({ name, kind, copyFromId: from || null });
          if (!r.ok) return setErr(r.error ?? "Couldn't create it.");
          setOpen(false); setName(""); router.push(`/templates/${r.id}`);
        });
      }}>
        <label className="block"><span className="label">Name</span><input autoFocus required value={name} onChange={(e) => setName(e.target.value)} placeholder="Season 3 spotlight" className={field} /></label>
        <label className="block"><span className="label">Type</span>
          <select value={kind} onChange={(e) => { setKind(e.target.value as typeof kind); setFrom(""); }} className={field}>
            <optgroup label="Cast">
              <option value="speaker_cycle">Spotlight plan (one cast member)</option>
              <option value="cohort_reveal">Cohort reveals</option>
            </optgroup>
            <optgroup label="Internal">
              <option value="organic_week">Weekly organic rhythm</option>
            </optgroup>
          </select></label>
        <label className="block"><span className="label">Start from</span>
          <select value={from} onChange={(e) => setFrom(e.target.value)} className={field}>
            <option value="">A blank template</option>
            {sources.map((t) => <option key={t.id} value={t.id}>A copy of {t.name}</option>)}
          </select></label>
        {err && <p role="alert" className="rounded-xl bg-hot-soft px-4 py-2.5 text-sm text-hot">{err}</p>}
        <button disabled={pending || readOnly} className={clsx(btn.primary, "w-full h-12")}>{readOnly ? "Demo is read-only" : pending ? "Creating…" : "Create template"}</button>
      </form>
    </Modal>
  );
}
