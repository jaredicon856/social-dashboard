"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { addCastPlan, changeCastPlan, removeCastPlan } from "@/lib/actions";
import { Card, btn, field } from "./ui";
import { ConfirmDelete } from "./ConfirmDelete";

/** Which plans a person is on, and a way to give them a spotlight plan once their episode is recorded. */
export function CastPlans({ castId, active, templates, episodeDate, readOnly }: {
  castId: string; active: { name: string; count: number; spotlight?: boolean }[]; templates: { id: string; name: string }[]; episodeDate: string | null; readOnly: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [tpl, setTpl] = useState(templates[0]?.id ?? "");
  const [date, setDate] = useState(episodeDate ?? "");
  const [upsell, setUpsell] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const hasSpotlight = active.some((a) => a.spotlight);
  const [changing, setChanging] = useState(false);
  const [askRemove, setAskRemove] = useState(false);
  const [askChange, setAskChange] = useState(false);
  return (
    <Card className="p-4 md:px-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-[.12em] text-muted">Plans</span>
        {active.length === 0 && <span className="text-sm text-muted">None yet. Add posts by hand, or start a plan.</span>}
        {active.map((a) => (
          <span key={a.name} className="inline-flex items-center gap-1 rounded-full bg-accent-soft py-1 pl-3 pr-1.5 text-[13px] font-semibold text-accent">
            {a.name} · {a.count} {a.count === 1 ? "item" : "items"}
            {a.spotlight && !readOnly && <>
              <button type="button" onClick={() => setChanging((c) => !c)} aria-label="Change plan" className="ml-1 grid size-6 place-items-center rounded-full hover:bg-accent/15"><Pencil size={13} /></button>
              <button type="button" onClick={() => setAskRemove(true)} aria-label="Remove plan" className="grid size-6 place-items-center rounded-full hover:bg-accent/15"><Trash2 size={13} /></button>
            </>}
          </span>
        ))}
        {!readOnly && !hasSpotlight && templates.length > 0 && !adding && <button type="button" onClick={() => setAdding(true)} className={`${btn.small} ml-auto`}><Plus size={14} /> Add a plan</button>}
      </div>
      {changing && hasSpotlight && (
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto]">
          <label className="block"><span className="label">Switch to template</span>
            <select value={tpl} onChange={(e) => setTpl(e.target.value)} className={field}>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          <div className="flex items-end gap-2">
            <button type="button" disabled={pending || !tpl} onClick={() => setAskChange(true)} className={btn.primary}>Switch plan</button>
            <button type="button" onClick={() => { setChanging(false); setErr(null); }} className={btn.small}>Cancel</button>
          </div>
          <p className="text-xs text-muted sm:col-span-2">The plan is rebuilt from the new template, counted from the episode date. Changes made to the old posts are lost. To move the whole plan, change the episode date instead.</p>
          {err && <p role="alert" className="rounded-xl bg-hot-soft px-4 py-2.5 text-sm text-hot sm:col-span-2">{err}</p>}
        </div>
      )}
      {err && !changing && !adding && <p role="alert" className="mt-3 rounded-xl bg-hot-soft px-4 py-2.5 text-sm text-hot">{err}</p>}
      <ConfirmDelete open={askRemove} onOpenChange={setAskRemove} busy={pending} what="This plan's posts and tasks and their files will be removed. Posts you added by hand stay."
        onConfirm={() => start(async () => { const r = await removeCastPlan(castId); setAskRemove(false); if (!r.ok) return setErr(r.error ?? "Couldn't remove it."); router.refresh(); })} />
      <ConfirmDelete open={askChange} onOpenChange={setAskChange} busy={pending} what="The current posts and tasks of this plan will be deleted and rebuilt from the new template."
        onConfirm={() => start(async () => { const r = await changeCastPlan(castId, tpl, false); setAskChange(false); if (!r.ok) return setErr(r.error ?? "Couldn't switch the plan."); setChanging(false); setErr(null); router.refresh(); })} />
      {adding && (
        <form className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto_auto]" onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await addCastPlan(castId, tpl, date || undefined, upsell);
            if (!r.ok) return setErr(r.error ?? "Couldn't add the plan.");
            setAdding(false); setErr(null); router.refresh();
          });
        }}>
          <label className="block"><span className="label">Template</span>
            <select value={tpl} onChange={(e) => setTpl(e.target.value)} className={field}>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          <label className="block"><span className="label">Episode date</span><input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={field} /></label>
          <div className="flex items-end gap-2">
            <button disabled={pending || !tpl || !date} className={btn.primary}>{pending ? "Building…" : "Build plan"}</button>
            <button type="button" onClick={() => { setAdding(false); setErr(null); }} className={btn.small}>Cancel</button>
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-3"><input type="checkbox" checked={upsell} onChange={(e) => setUpsell(e.target.checked)} className="size-4 accent-[var(--accent)]" /> Also add the Jason Blair podcast clip (booked the upsell)</label>
          {err && <p role="alert" className="rounded-xl bg-hot-soft px-4 py-2.5 text-sm text-hot sm:col-span-3">{err}</p>}
        </form>
      )}
    </Card>
  );
}
