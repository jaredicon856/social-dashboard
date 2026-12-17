"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import clsx from "clsx";
import { Plus, X } from "lucide-react";
import { createCast } from "@/lib/actions";
import { cohortLabel } from "@/lib/ui";
import { PROFILE_FIELDS } from "@/lib/socialUrls";
import { btn, field } from "./ui";

export function AddCast({ seasons, cohorts = [], templates = [], readOnly }: { seasons: { id: string; name: string }[]; templates?: { id: string; name: string }[]; cohorts?: { id: string; name: string; season_id: string; start_date?: string | null }[]; readOnly: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [f, setF] = useState({ name: "", business: "", date: "", season: seasons[0]?.id ?? "", cohort: "", plan: "", upsell: false, handles: {} as Record<string, string> });
  // A new person starts in their cohort's reveal schedule when it has a start date. Otherwise they start empty. A spotlight plan is chosen on purpose.
  const cohortStart = cohorts.find((c) => c.id === f.cohort)?.start_date ?? null;
  const plan = f.plan || (cohortStart ? "reveal" : "none");
  const revealBlocked = plan === "reveal" && !cohortStart;
  const revealWhy = !f.cohort ? "Choose a cohort first. The reveal posts count back from its start date." : "This cohort has no start date yet, so reveal posts can't be built. Pick another cohort or set its start date.";
  const spotlight = plan !== "none" && plan !== "reveal";
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className={btn.primary}><Plus size={17} /> Add cast member</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-ink/40" />
        <Dialog.Content aria-describedby={undefined} className="fixed z-[70] bg-bg outline-none inset-x-0 bottom-0 rounded-t-[28px] overflow-hidden md:inset-auto md:left-1/2 md:top-1/2 md:w-[min(720px,94vw)] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[28px] animate-[rise_.2s_ease-out]"><div className="max-h-[92dvh] overflow-y-auto p-6 pb-8 md:p-8">
          <div className="flex items-center justify-between mb-1">
            <Dialog.Title className="display text-2xl font-semibold">Add cast member</Dialog.Title>
            <Dialog.Close className="grid size-10 place-items-center rounded-full hover:bg-black/5" aria-label="Close"><X size={20} /></Dialog.Close>
          </div>
          <p className="text-sm text-muted mb-4">Choose which plan they start with, or none and add posts by hand. You can add a spotlight plan later, once their episode is recorded.</p>
          <form className="space-y-4" onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await createCast({ name: f.name, business: f.business, episodeDate: f.date || undefined, seasonId: f.season || null, cohortId: f.cohort || null, plan, includeOptional: spotlight && f.upsell, handles: f.handles });
              if (!r.ok) return setErr(r.error ?? "Couldn't add them.");
              setOpen(false);
              router.push(`/cast/${r.id}`);
            });
          }}>
            <label className="block"><span className="label">Name</span><input autoFocus required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={field} /></label>
            <label className="block"><span className="label">Business</span><input value={f.business} onChange={(e) => setF({ ...f, business: e.target.value })} className={field} /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="label">Episode date{!spotlight && <span className="font-normal normal-case tracking-normal text-muted"> (optional)</span>}</span><input type="date" required={spotlight} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} className={field} /></label>
              <label className="block"><span className="label">Season</span>
                <select value={f.season} onChange={(e) => setF({ ...f, season: e.target.value, cohort: "" })} className={field}>{seasons.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
            </div>
            {cohorts.some((c) => c.season_id === f.season) && (
              <label className="block"><span className="label">Cohort</span>
                <select value={f.cohort} onChange={(e) => setF({ ...f, cohort: e.target.value })} className={field}>
                  <option value="">Not assigned yet</option>
                  {cohorts.filter((c) => c.season_id === f.season).map((c) => <option key={c.id} value={c.id}>{cohortLabel(seasons.find((x) => x.id === c.season_id), c)}</option>)}
                </select></label>
            )}
            <label className="block"><span className="label">Plan</span>
              <select value={plan} onChange={(e) => setF({ ...f, plan: e.target.value })} className={field}>
                <option value="none">No plan yet (add posts by hand)</option>
                <option value="reveal">Cohort reveal</option>
                {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              {spotlight && <span className="mt-1 block text-xs text-muted">Counted from the episode date, so it needs one.</span>}</label>
            {revealBlocked && <p role="alert" className="rounded-xl bg-hot-soft px-4 py-2.5 text-sm font-semibold text-hot">{revealWhy}</p>}
            <fieldset>
              <legend className="label">Social links <span className="font-normal normal-case tracking-normal text-muted">(optional, for cross posting and tagging)</span></legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {PROFILE_FIELDS.map((p) => (
                  <label key={p.key} className="block"><span className="mb-1 block text-xs font-semibold text-muted">{p.label}</span>
                    <input type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" placeholder={p.example} value={f.handles[p.key] ?? ""}
                      onChange={(e) => setF({ ...f, handles: { ...f.handles, [p.key]: e.target.value } })} className={field} /></label>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-muted">An @handle works for Instagram, TikTok, X and YouTube. Two accounts on one platform? Separate them with |.</p>
            </fieldset>
            {spotlight && <label className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm">
              <input type="checkbox" checked={f.upsell} onChange={(e) => setF({ ...f, upsell: e.target.checked })} className="size-5 accent-[var(--accent)]" />
              <span>Also add the Jason Blair podcast clip <span className="text-muted">(only for speakers who booked that upsell)</span></span>
            </label>}
            {err && <p role="alert" className="rounded-xl bg-hot-soft px-4 py-2.5 text-sm text-hot">{err}</p>}
            <button disabled={pending || readOnly || revealBlocked} className={clsx(btn.primary, "w-full h-12")}>{readOnly ? "Demo is read-only" : pending ? "Adding…" : spotlight ? "Create plan" : plan === "reveal" ? "Add and build reveals" : "Add cast member"}</button>
          </form>
        </div></Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
