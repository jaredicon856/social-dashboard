"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { LayoutGrid, List as ListIcon, Search, Trash2 } from "lucide-react";
import { deleteCast } from "@/lib/actions";
import { Empty, field } from "./ui";
import { ConfirmDelete } from "./ConfirmDelete";

export interface Person {
  id: string; name: string; business: string | null; dateLabel: string; days: number | null; total: number; done: number; waiting: number; plans: string[]; where: string;
}
export interface Group { key: string; title?: string; label?: string; note?: string; empty?: string; members: Person[] }

const PALETTE = ["#8e3b90", "#0e97b8", "#c8895a", "#5b6bbf", "#3f8f6b", "#b4506f"];
const tint = (name: string) => PALETTE[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % PALETTE.length];
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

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
  const [where, setWhere] = useState("");
  const needle = q.trim().toLowerCase();
  const wheres = useMemo(() => [...new Set(groups.flatMap((g) => g.members.map((m) => m.where)))], [groups]);
  const shown = useMemo(() => groups.map((g) => ({ ...g, members: g.members.filter((m) => (!needle || `${m.name} ${m.business ?? ""}`.toLowerCase().includes(needle)) && (!where || m.where === where)) })), [groups, needle, where]);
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
  const Del = ({ m }: { m: Person }) => readOnly ? null : (
    <button onClick={() => { setAskId(m.id); setErr(null); }} aria-label={`Delete ${m.name}`} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-hot/10 hover:text-hot"><Trash2 size={16} /></button>
  );
  const askPerson = all.find((m) => m.id === askId);

  return (
    <div>
      <div className="mb-5 flex gap-2">
        <label className="relative flex-1">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <span className="sr-only">Search cast members</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search cast members" className={clsx(field, "!pl-10")} />
        </label>
        {wheres.length > 1 && (
          <select aria-label="Season and cohort" value={where} onChange={(e) => setWhere(e.target.value)} className={clsx(field, "!w-auto shrink-0")}>
            <option value="">All seasons and cohorts</option>
            {wheres.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        )}
        <div className="flex shrink-0 rounded-xl border border-line bg-surface p-0.5" role="group" aria-label="Cast layout">
          {([["cards", LayoutGrid, "Grid"], ["list", ListIcon, "List"]] as const).map(([v, Icon, l]) => (
            <button key={v} aria-pressed={mode === v} onClick={() => setMode(v)} className={clsx("h-10 px-3 rounded-[10px] text-[13px] font-semibold inline-flex items-center gap-1.5", mode === v ? "bg-ink text-white" : "text-muted")}>
              <Icon size={16} /><span className="hidden md:inline">{l}</span>
            </button>
          ))}
        </div>
      </div>
      {err && <p role="alert" className="mb-4 rounded-xl bg-hot-soft px-4 py-2.5 text-sm text-hot">{err}</p>}
      {(needle || where) && count === 0 && <Empty title="No one matches">Try a different name.</Empty>}
      <div className="space-y-9">
        {shown.map((g) => (!(needle || where) || g.members.length > 0) && (
          <section key={g.key}>
            {g.title && <h2 className="display text-2xl font-semibold mb-3">{g.title}</h2>}
            {g.label && <p className="text-[11px] font-bold uppercase tracking-[.12em] text-muted mb-2">{g.label}{g.note && <span className="ml-2 normal-case tracking-normal font-semibold text-[#8a5a05]">{g.note}</span>}</p>}
            {g.members.length === 0 ? <Empty title="No cast members yet">{g.empty}</Empty> : mode === "cards" ? (
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {g.members.map((m) => (
                  <li key={m.id} className="group relative">
                    <Link href={`/cast/${m.id}`} className={clsx("flex flex-col items-center rounded-[var(--radius)] border bg-surface px-4 pb-4 pt-6 text-center transition hover:border-accent/40 active:scale-[.995]", sel.has(m.id) ? "border-accent ring-2 ring-accent/15" : "border-line")}>
                      <span className="grid size-16 place-items-center rounded-full display text-2xl font-semibold text-white" style={{ background: tint(m.name) }}>{initials(m.name)}</span>
                      <p className="mt-3 w-full truncate font-semibold text-[17px]">{m.name}</p>
                      <p className="mt-0.5 text-sm text-muted">{m.dateLabel}{m.days !== null ? ` · ${Math.abs(m.days)} ${m.days >= 0 ? "days to go" : "days ago"}` : ""}</p>
                      <p className="mt-0.5 text-[11px] font-bold uppercase tracking-wider text-muted/80">{m.where}</p>
                      <span className="mt-2 flex flex-wrap justify-center gap-1.5">
                        {m.plans.length ? m.plans.map((pl) => <span key={pl} className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">{pl}</span>) : <span className="rounded-full bg-surface2 px-2.5 py-0.5 text-[11px] font-semibold text-muted">No plan yet</span>}
                      </span>
                      <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full border border-line bg-surface2"><div className="h-full bg-accent" style={{ width: `${m.total ? (m.done / m.total) * 100 : 0}%` }} /></div>
                      <p className="mt-2 text-xs text-muted">{m.done} of {m.total} live{m.waiting ? ` · ${m.waiting} need approval` : ""}</p>
                    </Link>
                    {!readOnly && <div className={clsx("absolute left-2 top-2 rounded-lg bg-surface/95 transition", sel.size ? "opacity-100" : "opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100")}>{Pick({ m })}</div>}
                    {!readOnly && <div className="absolute right-2 top-2 rounded-lg bg-surface/95 opacity-100 transition md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100">{Del({ m })}</div>}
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
                        <span className="block text-xs text-muted">{m.dateLabel} · {m.where} · {m.plans.length ? m.plans.join(" + ") : "No plan yet"} · {m.done} of {m.total} live{m.waiting ? ` · ${m.waiting} need approval` : ""}</span>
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
      <ConfirmDelete open={askId !== null} onOpenChange={(o) => !o && setAskId(null)} busy={pending}
        what={askPerson ? `${askPerson.name} and ${askPerson.total} ${askPerson.total === 1 ? "post" : "posts"} will be removed.` : ""} onConfirm={() => askId && remove(askId)} />
      <ConfirmDelete open={askBulk} onOpenChange={setAskBulk} busy={pending}
        what={`${sel.size} cast ${sel.size === 1 ? "member" : "members"} and all their posts will be removed.`} onConfirm={removeSelected} />
      {sel.size > 0 && (
        <div className="fixed z-30 inset-x-3 bottom-[76px] md:inset-x-auto md:bottom-6 md:left-[calc(50%+8rem)] md:-translate-x-1/2 md:w-[420px] rounded-2xl bg-ink text-white p-2.5 pl-5 shadow-[0_12px_40px_rgba(20,18,31,.35)] ring-1 ring-white/10 flex flex-wrap items-center gap-2" role="region" aria-label="Selected cast members">
          <span className="mr-auto text-sm font-semibold">{sel.size} selected</span>
          <button onClick={() => setAskBulk(true)} className="h-10 rounded-xl px-3.5 text-sm font-semibold bg-white/15 hover:bg-white/25 inline-flex items-center gap-1.5"><Trash2 size={15} /> Delete</button>
          <button onClick={() => { setSel(new Set()); setAskBulk(false); }} className="h-10 rounded-xl px-3 text-sm text-white/70">Clear</button>
        </div>
      )}
    </div>
  );
}
