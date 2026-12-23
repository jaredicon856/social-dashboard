"use client";

import { useState, useTransition } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import clsx from "clsx";
import { Trash2, X } from "lucide-react";
import { deleteStep, saveStep, type StepInput } from "@/lib/actions";
import type { StepRow, TemplateRow } from "@/lib/types";
import { btn, field } from "./ui";
import { ContentTypePicker } from "./ContentTypePicker";
import { useLabels } from "./LabelsContext";

const PLATS = ["instagram", "facebook", "youtube", "linkedin"];
const PLAT_NAME: Record<string, string> = { instagram: "Instagram", facebook: "Facebook", youtube: "YouTube", linkedin: "LinkedIn" };
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const blank = (t: TemplateRow, weekday?: number): StepInput => ({
  template_id: t.id, step: "", item_kind: "post", offset_days: t.kind === "organic_week" ? null : 0, weekday: t.kind === "organic_week" ? weekday ?? 0 : null,
  phase: null, post_type: null, mix: t.kind === "organic_week" ? "Brand" : "Speaker", goal: "Grow", placement: "Feed", platforms: ["instagram", "facebook"],
  owner_text: "Miah", hook: null, cta: null, source_footage: null, sop_ref: null, notes: null, optional: false, repeat_per_member: false, calendar_label: null,
});

export function StepEditor({ template, step, weekday, onClose, readOnly }: { template: TemplateRow; step: StepRow | null; weekday?: number; onClose: () => void; readOnly: boolean }) {
  const labels = useLabels();
  const [f, setF] = useState<StepInput>(step ? { ...step } as StepInput : blank(template, weekday));
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const organic = template.kind === "organic_week";
  const anchor = template.config?.anchor;
  const unit = template.kind === "cohort_reveal" ? "cohort start" : anchor === "package_send" ? "package send day" : anchor === "podcast_release" ? "podcast release day" : "episode";
  const set = <K extends keyof StepInput>(k: K, v: StepInput[K]) => setF((s) => ({ ...s, [k]: v }));
  const txt = (k: keyof StepInput) => ({ value: (f[k] as string | null) ?? "", onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(k, (e.target.value || null) as never) });
  const isPost = f.item_kind === "post";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      let label = f.calendar_label;
      if (isPost && !label) {
        const name = f.post_type?.trim() || f.step.slice(0, 40);
        label = organic ? `${name}` : template.kind === "cohort_reveal" ? `S2 · ${name}` : `[Name] · ${name}`;
      }
      const r = await saveStep({ ...f, calendar_label: isPost ? label : f.calendar_label, offset_days: organic ? null : f.offset_days ?? 0, weekday: organic ? f.weekday ?? 0 : null });
      if (!r.ok) return setErr(r.error ?? "Couldn't save.");
      onClose();
    });
  }

  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/40" />
        <Dialog.Content aria-describedby={undefined} className="fixed z-50 bg-bg outline-none flex flex-col inset-x-0 bottom-0 h-[93dvh] rounded-t-[28px] md:inset-y-0 md:right-0 md:left-auto md:bottom-0 md:h-auto md:w-[min(720px,92vw)] xl:w-[min(800px,70vw)] md:rounded-none md:rounded-l-[28px] overflow-hidden animate-[rise_.22s_cubic-bezier(.2,.8,.2,1)] md:animate-[slide_.22s_cubic-bezier(.2,.8,.2,1)]">
          <form onSubmit={submit} className="flex flex-col min-h-0 flex-1">
            <header className="shrink-0 px-5 pt-4 pb-3 border-b border-line flex items-center gap-3">
              <div className="flex-1"><p className="text-[11px] font-bold uppercase tracking-[.1em] text-muted">{template.name}</p>
                <Dialog.Title className="display text-2xl font-semibold">{step ? "Edit step" : "New step"}</Dialog.Title></div>
              <Dialog.Close type="button" className="grid size-10 place-items-center rounded-full hover:bg-black/5" aria-label="Close"><X size={20} /></Dialog.Close>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 space-y-5">
              <p className="rounded-xl bg-sun-soft px-4 py-2.5 text-sm text-[#7a5200]">Changes apply to plans created from now on. Plans that already exist keep their posts.</p>
              <div className="flex gap-2">
                {(["post", "task"] as const).map((k) => (
                  <button type="button" key={k} aria-pressed={f.item_kind === k} onClick={() => set("item_kind", k)}
                    className={clsx("h-10 flex-1 rounded-xl text-sm font-semibold border", f.item_kind === k ? "bg-ink text-white border-ink" : "bg-surface border-line")}>{k === "post" ? labels.itemKind.post : labels.itemKind.task}</button>
                ))}
              </div>
              <label className="block"><span className="label">What happens</span><textarea required rows={3} {...txt("step")} className={field} /></label>

              <div className="grid grid-cols-2 gap-3">
                {organic ? (
                  <label className="block"><span className="label">Weekday</span>
                    <select value={f.weekday ?? 0} onChange={(e) => set("weekday", Number(e.target.value))} className={field}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label>
                ) : (
                  <label className="block"><span className="label">Days from {unit}</span>
                    <input type="number" inputMode="numeric" value={f.offset_days ?? 0} onChange={(e) => set("offset_days", Number(e.target.value))} className={field} />
                    <span className="mt-1 block text-xs text-muted">Negative is before, 0 is the day.</span></label>
                )}
                <label className="block"><span className="label">Owner</span><input {...txt("owner_text")} className={field} /></label>
              </div>

              {isPost && (<>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block"><span className="label">Content type</span>
                    <select value={f.mix ?? ""} onChange={(e) => set("mix", e.target.value)} className={field}>{Object.entries(labels.mix).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                  <label className="block"><span className="label">Goal</span>
                    <select value={f.goal ?? ""} onChange={(e) => set("goal", e.target.value || null)} className={field}>{Object.entries(labels.goal).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                  <label className="block"><span className="label">Placement</span>
                    <select value={f.placement ?? "Feed"} onChange={(e) => set("placement", e.target.value)} className={field}>{Object.entries(labels.placement).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                  <label className="block"><span className="label">Post type</span><ContentTypePicker value={f.post_type ?? ""} onChange={(v) => set("post_type", (v || null) as never)} /></label>
                </div>
                <div>
                  <span className="label">Platforms</span>
                  <div className="flex flex-wrap gap-1.5">
                    {PLATS.map((p) => (
                      <button type="button" key={p} aria-pressed={f.platforms.includes(p)} onClick={() => set("platforms", f.platforms.includes(p) ? f.platforms.filter((x) => x !== p) : [...f.platforms, p])}
                        className={clsx("h-9 rounded-full px-3.5 text-[13px] font-semibold border", f.platforms.includes(p) ? "bg-accent text-white border-accent" : "bg-surface border-line text-muted")}>{PLAT_NAME[p] ?? p}</button>
                    ))}
                  </div>
                </div>
                <label className="block"><span className="label">Hook</span><textarea rows={2} {...txt("hook")} className={field} /><span className="mt-1 block text-xs text-muted">[Name] fills in automatically. Anything else in [brackets] must be filled in by hand.</span></label>
                <label className="block"><span className="label">Call to action</span><textarea rows={2} {...txt("cta")} className={field} /></label>
              </>)}

              <label className="block"><span className="label">Phase</span><select value={f.phase ?? ""} onChange={(e) => set("phase", (e.target.value || null) as never)} className={field}>
                <option value="">None</option>
                {f.phase && !labels.phases.some((p) => p.name === f.phase) && <option value={f.phase}>{f.phase}</option>}
                {labels.phases.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
              </select></label>
              <label className="block"><span className="label">Source footage</span><input {...txt("source_footage")} className={field} /></label>
              <label className="block"><span className="label">SOP</span><input {...txt("sop_ref")} className={field} /></label>
              <label className="block"><span className="label">Notes</span><textarea rows={3} {...txt("notes")} className={field} /></label>
              {!organic && isPost && template.kind === "speaker_cycle" && (
                <label className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm">
                  <input type="checkbox" checked={f.optional} onChange={(e) => set("optional", e.target.checked)} className="size-5 accent-[var(--accent)]" />
                  Optional: only for cast members who opt in
                </label>
              )}
              {template.kind === "cohort_reveal" && isPost && (
                <label className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm">
                  <input type="checkbox" checked={f.repeat_per_member} onChange={(e) => set("repeat_per_member", e.target.checked)} className="size-5 accent-[var(--accent)]" />
                  One post per cast member in the cohort
                </label>
              )}
              {err && <p role="alert" className="rounded-xl bg-hot-soft px-4 py-2.5 text-sm text-hot">{err}</p>}
            </div>
            {!readOnly && (
              <footer className="shrink-0 border-t border-line bg-bg px-5 py-3 safe-bottom flex items-center gap-2">
                {step && (confirmDel
                  ? <button type="button" disabled={pending} onClick={() => start(async () => { const r = await deleteStep(step.id); if (r.ok) onClose(); else setErr(r.error ?? ""); })} className={clsx(btn.small, "!bg-hot !text-white !border-hot")}>Yes, delete it</button>
                  : <button type="button" onClick={() => setConfirmDel(true)} className={btn.small} aria-label="Delete step"><Trash2 size={14} /> Delete</button>)}
                <button disabled={pending} className={clsx(btn.primary, "ml-auto")}>{pending ? "Saving…" : "Save step"}</button>
              </footer>
            )}
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
