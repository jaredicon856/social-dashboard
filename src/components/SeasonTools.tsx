"use client";

import { useState, useTransition } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import clsx from "clsx";
import { CalendarClock, Plus, X } from "lucide-react";
import { addCohort, addSeason, rebuildReveals, updateSetting } from "@/lib/actions";
import { btn, field } from "./ui";

export function Modal({ title, trigger, children, open, setOpen, wide }: { title: string; trigger: React.ReactNode; children: React.ReactNode; open: boolean; setOpen: (o: boolean) => void; wide?: boolean }) {
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-ink/40" />
        <Dialog.Content aria-describedby={undefined} className={clsx("fixed z-[70] bg-bg outline-none inset-x-0 bottom-0 rounded-t-[28px] md:inset-auto md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[28px] animate-[rise_.2s_ease-out]",
          wide ? "overflow-hidden md:w-[min(760px,94vw)]" : "p-5 pb-8 md:w-[440px]")}>
          <div className={wide ? "max-h-[92dvh] overflow-y-auto p-6 pb-8 md:p-8" : undefined}>
            <div className="flex items-center justify-between mb-4">
              <Dialog.Title className={clsx("display font-semibold", wide ? "text-3xl" : "text-2xl")}>{title}</Dialog.Title>
              <Dialog.Close className="grid size-10 place-items-center rounded-full hover:bg-black/5" aria-label="Close"><X size={20} /></Dialog.Close>
            </div>
            {children}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function AddSeason({ readOnly }: { readOnly: boolean }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Modal title="Add a season" open={open} setOpen={setOpen} trigger={<button className={btn.ghost}><Plus size={17} /> Season</button>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await addSeason(name); if (!r.ok) return setErr(r.error ?? ""); setOpen(false); setName(""); }); }}>
        <label className="block"><span className="label">Name</span><input autoFocus required value={name} onChange={(e) => setName(e.target.value)} placeholder="Season 3" className={field} /></label>
        {err && <p role="alert" className="rounded-xl bg-hot-soft px-4 py-2.5 text-sm text-hot">{err}</p>}
        <button disabled={pending || readOnly} className={clsx(btn.primary, "w-full h-12")}>{readOnly ? "Demo is read-only" : "Add season"}</button>
      </form>
    </Modal>
  );
}

export function AddCohort({ seasonId, seasonName, readOnly }: { seasonId: string; seasonName: string; readOnly: boolean }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Modal title={`New cohort in ${seasonName}`} open={open} setOpen={setOpen} trigger={<button className={btn.small}><Plus size={14} /> Cohort</button>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await addCohort(seasonId, name, date || null); if (!r.ok) return setErr(r.error ?? ""); setOpen(false); setName(""); setDate(""); }); }}>
        <label className="block"><span className="label">Name</span><input autoFocus required value={name} onChange={(e) => setName(e.target.value)} placeholder="Cohort 3" className={field} /></label>
        <label className="block"><span className="label">Start date (optional)</span><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} /></label>
        {err && <p role="alert" className="rounded-xl bg-hot-soft px-4 py-2.5 text-sm text-hot">{err}</p>}
        <button disabled={pending || readOnly} className={clsx(btn.primary, "w-full h-12")}>{readOnly ? "Demo is read-only" : "Add cohort"}</button>
      </form>
    </Modal>
  );
}

const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function CohortControls({ cohortId, startDate, confirmed, weekdays, memberCount, readOnly }: {
  cohortId: string; startDate: string | null; confirmed: boolean; weekdays: number[]; memberCount: number; readOnly: boolean;
}) {
  const [date, setDate] = useState(startDate ?? "");
  const [days, setDays] = useState(weekdays);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ text: string; warn?: string[] } | null>(null);

  const build = (d?: string) => start(async () => {
    if (JSON.stringify(days) !== JSON.stringify(weekdays)) await updateSetting("reveal_weekdays", days);
    const r = await rebuildReveals(cohortId, d);
    setMsg(r.ok ? { text: memberCount ? "Reveal schedule rebuilt." : "Start date saved. Add cast members to this cohort to schedule their reveals.", warn: r.warnings } : { text: r.error ?? "Couldn't rebuild." });
  });

  return (
    <div className="rounded-2xl border border-line bg-surface p-4 md:p-5 space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto] items-end">
        <label className="block"><span className="label">Cohort start date {!confirmed && startDate && <span className="normal-case tracking-normal text-[#8a5a05]">· not confirmed</span>}</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} disabled={readOnly} className={field} /></label>
        <button disabled={pending || readOnly || !date || (date === startDate && confirmed)} onClick={() => build(date)} className={btn.ink}><CalendarClock size={16} /> {date === startDate && !confirmed ? "Confirm date" : "Save date"}</button>
      </div>
      <div>
        <span className="label">Reveal posts go out on</span>
        <div className="flex flex-wrap gap-1.5">
          {WD.map((d, i) => (
            <button key={d} type="button" aria-pressed={days.includes(i)} disabled={readOnly} onClick={() => setDays((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i].sort()))}
              className={clsx("h-10 min-w-[52px] rounded-full px-3 text-sm font-semibold border", days.includes(i) ? "bg-accent text-white border-accent" : "bg-surface border-line text-muted")}>{d}</button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">One reveal per cast member, filling these days from the first reveal date up to the day before the cohort starts.</p>
      </div>
      <button disabled={pending || readOnly || !startDate || days.length === 0} onClick={() => build()} className={btn.primary}>{pending ? "Working…" : "Rebuild reveal schedule"}</button>
      {msg && (
        <div role="status" className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent">
          <p className="font-medium">{msg.text}</p>
          {msg.warn && msg.warn.length > 0 && <ul className="mt-1.5 list-disc pl-5 text-[#7a5200]">{msg.warn.map((w) => <li key={w}>{w}</li>)}</ul>}
        </div>
      )}
    </div>
  );
}
