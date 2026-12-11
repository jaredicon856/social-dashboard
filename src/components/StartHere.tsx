"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, Check, X } from "lucide-react";

export interface GuideStep { id: string; title: string; body: string; href: string; cta: string; done: boolean }

const KEY = "si-start-hidden";
const listeners = new Set<() => void>();
const read = () => (typeof localStorage === "undefined" ? "0" : localStorage.getItem(KEY) ?? "0");
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };
const setHidden = (v: boolean) => { localStorage.setItem(KEY, v ? "1" : "0"); listeners.forEach((l) => l()); };

export function StartHere({ steps }: { steps: GuideStep[] }) {
  const hidden = useSyncExternalStore(subscribe, read, () => "1") === "1";
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);

  if (hidden) {
    return (
      <button onClick={() => setHidden(false)} className="text-sm font-bold text-accent">Show the Start here guide</button>
    );
  }
  return (
    <section aria-label="Start here" className="rounded-[var(--radius)] border border-line bg-surface p-5 md:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[.14em] text-accent">Start here</p>
          <h2 className="display mt-1 text-2xl md:text-[28px]">{done === steps.length ? "You are all set." : "Five steps to your first live post"}</h2>
          <p className="mt-1 text-sm text-muted">{done} of {steps.length} done. Each step ticks itself off when you finish it.</p>
        </div>
        <button onClick={() => setHidden(true)} aria-label="Hide the guide" className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-black/5"><X size={18} /></button>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-black/[.06]"><div className="h-full rounded-full bg-accent transition-all" style={{ width: `${(done / steps.length) * 100}%` }} /></div>

      <ol className="mt-5 grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
        {steps.map((s, i) => {
          const isNext = next?.id === s.id;
          return (
            <li key={s.id} className={clsx("flex gap-3 rounded-2xl border p-4", s.done ? "border-line bg-surface2" : isNext ? "border-accent/40 bg-accent-soft/50" : "border-line")}>
              <span className={clsx("mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-xs font-extrabold", s.done ? "bg-accent text-white" : "bg-black/[.06] text-ink/70")}>
                {s.done ? <Check size={15} strokeWidth={3} /> : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className={clsx("font-bold leading-snug", s.done && "text-muted line-through decoration-1")}>{s.title}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">{s.body}</p>
                {!s.done && <Link href={s.href} className="mt-2 inline-flex items-center gap-1 text-sm font-bold text-accent">{s.cta} <ArrowRight size={14} /></Link>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
