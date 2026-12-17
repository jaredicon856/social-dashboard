"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { addCastPlan } from "@/lib/actions";
import { Card, btn, field } from "./ui";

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
  return (
    <Card className="p-4 md:px-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-[.12em] text-muted">Plans</span>
        {active.length === 0 && <span className="text-sm text-muted">None yet. Add posts by hand, or start a plan.</span>}
        {active.map((a) => <span key={a.name} className="rounded-full bg-accent-soft px-3 py-1 text-[13px] font-semibold text-accent">{a.name} · {a.count} {a.count === 1 ? "item" : "items"}</span>)}
        {!readOnly && !hasSpotlight && templates.length > 0 && !adding && <button type="button" onClick={() => setAdding(true)} className={`${btn.small} ml-auto`}><Plus size={14} /> Add a plan</button>}
      </div>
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
