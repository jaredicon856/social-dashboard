"use client";

import { useState, useTransition } from "react";
import clsx from "clsx";
import { Pencil } from "lucide-react";
import { updateCast } from "@/lib/actions";
import { cohortLabel } from "@/lib/ui";
import { PROFILE_FIELDS } from "@/lib/socialUrls";
import type { CastRow, CohortRow, SeasonRow } from "@/lib/types";
import { Modal } from "./SeasonTools";
import { btn, field } from "./ui";

/** Edit a cast member's details. The episode date has its own control on the page, since it moves the plan. */
export function EditCast({ member, seasons, cohorts, readOnly }: { member: CastRow; seasons: SeasonRow[]; cohorts: CohortRow[]; readOnly: boolean }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: member.name, business: member.business ?? "", season: member.season_id ?? "", cohort: member.cohort_id ?? "", handles: member.handles ?? {}, notes: member.tagging_notes ?? "" });
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (readOnly) return null;
  const options = cohorts.filter((c) => c.season_id === f.season);
  return (
    <Modal title="Edit cast member" open={open} setOpen={setOpen}
      trigger={<button className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/15 px-3 text-[13px] font-semibold text-white hover:bg-white/25"><Pencil size={14} /> Edit details</button>}>
      <form className="max-h-[70dvh] space-y-4 overflow-y-auto pr-1" onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await updateCast(member.id, { name: f.name, business: f.business || null, season_id: f.season || null, cohort_id: f.cohort || null, handles: f.handles, tagging_notes: f.notes || null });
          if (!r.ok) return setErr(r.error ?? "Couldn't save.");
          setOpen(false);
        });
      }}>
        <label className="block"><span className="label">Name</span><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={field} />
          <span className="mt-1 block text-xs text-muted">A new name also updates the titles of their posts.</span></label>
        <label className="block"><span className="label">Business</span><input value={f.business} onChange={(e) => setF({ ...f, business: e.target.value })} className={field} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="label">Season</span>
            <select value={f.season} onChange={(e) => setF({ ...f, season: e.target.value, cohort: "" })} className={field}>
              <option value="">None</option>{seasons.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select></label>
          <label className="block"><span className="label">Cohort</span>
            <select value={f.cohort} onChange={(e) => setF({ ...f, cohort: e.target.value })} className={field} disabled={!f.season}>
              <option value="">Not assigned</option>{options.map((c) => <option key={c.id} value={c.id}>{cohortLabel(seasons.find((s) => s.id === c.season_id), c)}</option>)}
            </select></label>
        </div>
        <fieldset>
          <legend className="label">Social links</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {PROFILE_FIELDS.map((p) => (
              <label key={p.key} className="block"><span className="mb-1 block text-xs font-semibold text-muted">{p.label}</span>
                <input type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" placeholder={p.example} value={f.handles[p.key] ?? ""} onChange={(e) => setF({ ...f, handles: { ...f.handles, [p.key]: e.target.value } })} className={field} /></label>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-muted">An @handle works for Instagram, TikTok, X and YouTube. Two accounts on one platform? Separate them with |.</p>
        </fieldset>
        <label className="block"><span className="label">Notes for tagging</span>
          <textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="e.g. Instagram is the company account. Tag him personally on LinkedIn." className={field} /></label>
        {err && <p role="alert" className="rounded-xl bg-hot-soft px-4 py-2.5 text-sm text-hot">{err}</p>}
        <button disabled={pending} className={clsx(btn.primary, "w-full h-12")}>{pending ? "Saving…" : "Save changes"}</button>
      </form>
    </Modal>
  );
}
