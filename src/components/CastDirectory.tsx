"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { LayoutGrid, List as ListIcon, Search, Trash2 } from "lucide-react";
import { deleteCast } from "@/lib/actions";
import { Empty, field } from "./ui";

export interface Person {
  id: string; name: string; business: string | null; dateLabel: string; days: number | null; total: number; done: number; waiting: number;
}
export interface Group { key: string; title?: string; label?: string; note?: string; empty?: string; members: Person[] }

/** The cast, as cards or a list, with a search box and a delete button on every person. */
export function CastDirectory({ groups, readOnly }: { groups: Group[]; readOnly: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<"cards" | "list">("cards");
  const [q, setQ] = useState("");
  const [askId, setAskId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [askBulk, setAskBulk] = useState(false);
  const [pending, start] = useTransition();
  const toggle = (id: string) => setSel((x) => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const all = useMemo(() => groups.flatMap((g) => g.members), [groups]);
  const needle = q.trim().toLowerCase();
  const shown = useMemo(() => groups.map((g) => ({ ...g, members: needle ? g.members.filter((m) => `${m.name} ${m.business ?? ""}`.toLowerCase().includes(needle)) : g.members })), [groups, needle]);
  const count = shown.reduce((n, g) => n + g.members.length, 0);

  const remove = (id: string) => start(async () => {
    const r = await deleteCast(id);
    setAskId(null);
    if (!r.ok) return setErr(r.error ?? "Couldn't delete.");
    setErr(null); router.refresh();
  });

  const removeSelected = () => start(async () => {
    const ids = [...sel]; const failed: string[] = []; const failedIds: string[] = []; let ok = 0;
    for (const id of ids) {
      const r = await deleteCast(id);
      if (r.ok) ok++; else { failedIds.push(id); failed.push(`${all.find((m) => m.id === id)?.name ?? "Someone"}: ${r.error ?? "couldn't delete"}`); }
    }
    setAskBulk(false); setSel(new Set(failedIds));
    setErr(failed.length ? `Deleted ${ok}. ${failed.join(" ")}` : null);
    router.refresh();
  });
  const Pick = ({ m }: { m: Person }) => readOnly ? null : (
    <label className="grid size-9 shrink-0 cursor-pointer place-items-center">
      <span className="sr-only">Select {m.name}</span>
      <input type="checkbox" checked={sel.has(m.id)} onChange={() => toggle(m.id)} className="size-5 accent-[var(--accent)]" />
    </label>
  );
  const Del = ({ m }: { m: Person }) => readOnly ? null : askId === m.id ? (
    <span className="flex items-center gap-1.5 text-sm" role="group" aria-label={`Delete ${m.name}`}>
      <span className="hidden sm:inline">Delete {m.name.split(" ")[0]} and {m.total} {m.total === 1 ? "post" : "posts"}?</span>
      <button disabled={pending} onClick={() => remove(m.id)} className="h-9 rounded-lg bg-hot px-3 text-sm font-bold text-white">Delete</button>
      <button onClick={() => setAskId(null)} className="h-9 rounded-lg px-2.5 text-sm text-muted">Keep</button>
    </span>
  ) : (
    <button onClick={() => { setAskId(m.id); setErr(null); }} aria-label={`Delete ${m.name}`} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-hot/10 hover:text-hot"><Trash2 size={16} /></button>
  );

  return (
    <div>
      <div className="mb-5 flex gap-2">
        <label className="relative flex-1">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <span className="sr-only">Search cast members</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search cast members" className={clsx(field, "!pl-10")} />
        </label>
        <div className="flex shrink-0 rounded-xl border border-line bg-surface p-0.5" role="group" aria-label="Cast layout">
          {([["cards", LayoutGrid, "Grid"], ["list", ListIcon, "List"]] as const).map(([v, Icon, l]) => (
            <button key={v} aria-pressed={mode === v} onClick={() => setMode(v)} className={clsx("h-10 px-3 rounded-[10px] text-[13px] font-semibold inline-flex items-center gap-1.5", mode === v ? "bg-ink text-white" : "text-muted")}>
              <Icon size={16} /><span className="hidden md:inline">{l}</span>
            </button>
          ))}
        </div>
      </div>
      {err && <p role="alert" className="mb-4 rounded-xl bg-hot-soft px-4 py-2.5 text-sm text-hot">{err}</p>}
      {needle && count === 0 && <Empty title="No one matches">Try a different name.</Empty>}
      <div className="space-y-9">
        {shown.map((g) => (!needle || g.members.length > 0) && (
          <section key={g.key}>
            {g.title && <h2 className="display text-2xl font-semibold mb-3">{g.title}</h2>}
            {g.label && <p className="text-[11px] font-bold uppercase tracking-[.12em] text-muted mb-2">{g.label}{g.note && <span className="ml-2 normal-case tracking-normal font-semibold text-[#8a5a05]">{g.note}</span>}</p>}
            {g.members.length === 0 ? <Empty title="No cast members yet">{g.empty}</Empty> : mode === "cards" ? (
              <ul className="grid gap-3 sm:grid-cols-2">
                {g.members.map((m) => (
                  <li key={m.id} className="relative">
                    <Link href={`/cast/${m.id}`} className="block rounded-[var(--radius)] border border-line bg-surface p-4 hover:border-accent/40 active:scale-[.995] transition">
                      <div className="flex items-center gap-3.5">
                        <span className="grid size-12 place-items-center rounded-full bg-accent-soft text-accent display text-xl font-semibold">{m.name[0]}</span>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[17px] truncate">{m.name}</p>
                          <p className="text-sm text-muted">{m.dateLabel}</p>
                        </div>
                        {m.days !== null && <div className="text-right"><p className="display text-2xl font-semibold leading-none">{Math.abs(m.days)}</p><p className="text-[11px] text-muted">{m.days >= 0 ? "days to go" : "days ago"}</p></div>}
                      </div>
                      <div className="mt-4 h-1.5 rounded-full bg-surface2 border border-line overflow-hidden"><div className="h-full bg-accent" style={{ width: `${m.total ? (m.done / m.total) * 100 : 0}%` }} /></div>
                      <p className="mt-2 text-xs text-muted">{m.done} of {m.total} posts live{m.waiting ? ` · ${m.waiting} need approval` : ""}</p>
                    </Link>
                    {!readOnly && <div className="absolute right-2 top-2 rounded-lg bg-surface/95">{Pick({ m })}</div>}
                    {!readOnly && <div className="absolute right-2 bottom-2 rounded-lg bg-surface/95">{Del({ m })}</div>}
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius)] border border-line bg-surface">
                {g.members.map((m) => (
                  <li key={m.id} className="flex items-center gap-1 pl-2 pr-2">
                    {Pick({ m })}
                    <Link href={`/cast/${m.id}`} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 hover:bg-surface2">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent display text-base font-semibold">{m.name[0]}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{m.name}{m.business && <span className="font-normal text-muted"> · {m.business}</span>}</span>
                        <span className="block text-xs text-muted">{m.dateLabel} · {m.done} of {m.total} live{m.waiting ? ` · ${m.waiting} need approval` : ""}</span>
                      </span>
                      {m.days !== null && <span className="shrink-0 text-xs text-muted">{Math.abs(m.days)} {m.days >= 0 ? "days to go" : "days ago"}</span>}
                    </Link>
                    {Del({ m })}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
      {sel.size > 0 && (
        <div className="fixed z-30 inset-x-3 bottom-[76px] md:bottom-6 md:left-[calc(16rem+2.5rem)] md:right-auto md:w-[520px] rounded-2xl bg-ink text-white p-2.5 pl-4 shadow-xl flex flex-wrap items-center gap-2" role="region" aria-label="Selected cast members">
          <span className="mr-auto text-sm font-semibold">{sel.size} selected</span>
          {askBulk ? (
            <span className="flex items-center gap-1.5">
              <span className="text-sm">Delete {sel.size} and all their posts?</span>
              <button disabled={pending} onClick={removeSelected} className="h-10 rounded-xl bg-hot px-3.5 text-sm font-bold text-white">{pending ? "Deleting…" : "Delete"}</button>
              <button onClick={() => setAskBulk(false)} className="h-10 rounded-xl px-3 text-sm text-white/70">Keep</button>
            </span>
          ) : <button onClick={() => setAskBulk(true)} className="h-10 rounded-xl px-3.5 text-sm font-semibold bg-white/15 hover:bg-white/25 inline-flex items-center gap-1.5"><Trash2 size={15} /> Delete</button>}
          <button onClick={() => { setSel(new Set()); setAskBulk(false); }} className="h-10 rounded-xl px-3 text-sm text-white/70">Clear</button>
        </div>
      )}
    </div>
  );
}
