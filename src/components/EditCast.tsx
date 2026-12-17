"use client";

import { useState, useTransition } from "react";
import clsx from "clsx";
import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteCast, updateCast } from "@/lib/actions";
import { cohortLabel } from "@/lib/ui";
import { PROFILE_FIELDS } from "@/lib/socialUrls";
import type { CastRow, CohortRow, SeasonRow } from "@/lib/types";
import { Modal } from "./SeasonTools";
import { ConfirmDelete } from "./ConfirmDelete";
import { CastPlans } from "./CastPlans";
import { btn, field } from "./ui";

/** Edit a cast member's details. The episode date has its own control on the page, since it moves the plan. */
export function EditCast({ member, seasons, cohorts, postCount = 0, plans, readOnly }: { member: CastRow; seasons: SeasonRow[]; cohorts: CohortRow[]; postCount?: number; plans?: { active: { name: string; count: number; spotlight?: boolean }[]; templates: { id: string; name: string }[] }; readOnly: boolean }) {
  const router = useRouter();
  const [askDelete, setAskDelete] = useState(false);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: member.name, business: member.business ?? "", season: member.season_id ?? "", cohort: member.cohort_id ?? "", handles: member.handles ?? {} });
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (readOnly) return null;
  const options = cohorts.filter((c) => c.season_id === f.season);
  return (
    <Modal wide title="Edit cast member" open={open} setOpen={setOpen}
      trigger={<button className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/15 px-3 text-[13px] font-semibold text-white hover:bg-white/25"><Pencil size={14} /> Edit details</button>}>
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await updateCast(member.id, { name: f.name, business: f.business || null, season_id: f.season || null, cohort_id: f.cohort || null, handles: f.handles });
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
          <div className="space-y-2.5">
            {PROFILE_FIELDS.map((p) => (
              <label key={p.key} className="block"><span className="mb-1 block text-sm font-semibold text-muted">{p.label}</span>
                <input type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" placeholder={p.example} value={f.handles[p.key] ?? ""} onChange={(e) => setF({ ...f, handles: { ...f.handles, [p.key]: e.target.value } })} className={field} /></label>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-muted">An @handle works for Instagram, TikTok, X and YouTube. Two accounts on one platform? Separate them with |.</p>
        </fieldset>
        {err && <p role="alert" className="rounded-xl bg-hot-soft px-4 py-2.5 text-sm text-hot">{err}</p>}
        <button disabled={pending} className={clsx(btn.primary, "w-full h-12")}>{pending ? "Saving…" : "Save changes"}</button>
      </form>
      {plans && (
        <div className="mt-5 border-t border-line pt-4">
          <p className="label mb-2">Plan</p>
          <CastPlans castId={member.id} episodeDate={member.episode_date} readOnly={readOnly} active={plans.active} templates={plans.templates} />
        </div>
      )}
      <div className="mt-5 border-t border-line pt-4">
        <button type="button" onClick={() => setAskDelete(true)} className="inline-flex h-10 items-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold text-hot hover:bg-hot/10"><Trash2 size={15} /> Delete cast member</button>
        <ConfirmDelete open={askDelete} onOpenChange={setAskDelete} busy={pending}
          what={`${member.name} and their ${postCount} ${postCount === 1 ? "item" : "items"} will be removed.`}
          onConfirm={() => start(async () => {
            const r = await deleteCast(member.id);
            if (!r.ok) { setAskDelete(false); return setErr(r.error ?? "Couldn't delete."); }
            setAskDelete(false); setOpen(false); router.push("/cast");
          })} />
      </div>
    </Modal>
  );
}
