"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { addCastPlan, addExtraPlan, changeCastPlan, removeCastPlan, removeExtraPlan } from "@/lib/actions";
import { ANCHORS } from "@/lib/types";
import { Card, btn, field } from "./ui";
import { ConfirmDelete } from "./ConfirmDelete";

/** Which plans a person is on, and a way to give them a spotlight plan once their episode is recorded. */
type Extra = { id: string; name: string; count: number; date: string; airDate: string | null; anchor: keyof typeof ANCHORS };
export function CastPlans({ castId, active, templates, episodeDate, readOnly, extras = [], extraTemplates = [] }: {
  castId: string; active: { name: string; count: number; spotlight?: boolean }[]; templates: { id: string; name: string }[]; episodeDate: string | null; readOnly: boolean;
  extras?: Extra[]; extraTemplates?: { id: string; name: string; anchor: keyof typeof ANCHORS }[];
}) {
  const [xAdding, setXAdding] = useState(false);
  const [xTpl, setXTpl] = useState(extraTemplates[0]?.id ?? "");
  const [xDate, setXDate] = useState("");
  const [xAir, setXAir] = useState(episodeDate ?? "");
  const [xErr, setXErr] = useState<string | null>(null);
  const [xRemove, setXRemove] = useState<string | null>(null);
  const xAnchor = extraTemplates.find((t) => t.id === xTpl)?.anchor;
  const xLeft = extraTemplates.filter((t) => !extras.some((e) => e.name === t.name));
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
        {extras.map((x) => (
          <span key={x.id} className="inline-flex items-center gap-1 rounded-full bg-accent-soft py-1 pl-3 pr-1.5 text-[13px] font-semibold text-accent">
            {x.name} · {x.count} items · {ANCHORS[x.anchor].short} = {x.date}{x.airDate ? ` · airs ${x.airDate}` : ""}
            {!readOnly && <button type="button" onClick={() => setXRemove(x.id)} aria-label={`Remove ${x.name}`} className="grid size-6 place-items-center rounded-full hover:bg-accent/15"><Trash2 size={13} /></button>}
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
      {!readOnly && xLeft.length > 0 && !xAdding && <div className="mt-3"><button type="button" onClick={() => { setXAdding(true); setXTpl(xLeft[0].id); }} className={btn.small}><Plus size={14} /> Add teaser or podcast plan</button></div>}
      {xAdding && (
        <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await addExtraPlan(castId, xTpl, xDate, xAnchor === "package_send" ? xAir : undefined);
            if (!r.ok) return setXErr(r.error ?? "Couldn't add the plan.");
            setXAdding(false); setXErr(null); setXDate(""); router.refresh();
          });
        }}>
          <label className="block"><span className="label">Plan</span>
            <select value={xTpl} onChange={(e) => setXTpl(e.target.value)} className={field}>{xLeft.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          <label className="block"><span className="label">{xAnchor ? ANCHORS[xAnchor].label : "Date"}</span><input type="date" required value={xDate} onChange={(e) => setXDate(e.target.value)} className={field} /></label>
          {xAnchor === "package_send" && <label className="block"><span className="label">Episode air date</span><input type="date" required value={xAir} onChange={(e) => setXAir(e.target.value)} className={field} /></label>}
          {xAnchor === "podcast_release" && <p className="self-end text-xs text-muted">Keep the release at least 5 days from their Speaker Spotlight episode.</p>}
          <div className="flex items-end gap-2">
            <button disabled={pending || !xTpl || !xDate} className={btn.primary}>{pending ? "Building…" : "Build plan"}</button>
            <button type="button" onClick={() => { setXAdding(false); setXErr(null); }} className={btn.small}>Cancel</button>
          </div>
          {xErr && <p role="alert" className="rounded-xl bg-hot-soft px-4 py-2.5 text-sm text-hot sm:col-span-2">{xErr}</p>}
        </form>
      )}
      <ConfirmDelete open={xRemove !== null} onOpenChange={(o) => !o && setXRemove(null)} busy={pending} what="This plan's posts and tasks and their files will be removed."
        onConfirm={() => start(async () => { const r = await removeExtraPlan(xRemove!); setXRemove(null); if (!r.ok) return setXErr(r.error ?? "Couldn't remove it."); router.refresh(); })} />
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
