"use client";

import { useMemo, useState, useTransition } from "react";
import clsx from "clsx";
import { Check, Download, Search } from "lucide-react";
import { transition } from "@/lib/actions";
import { addDays, type Status } from "@/lib/scheduling";
import { KIND_META, fmtDate, fmtTime, type Kind } from "@/lib/ui";
import { useOpenPost } from "./OpenPost";
import { KindDot, Platforms, StatusBadge, btn, field, Empty } from "./ui";
import { NewPostButton } from "./CreatePost";

export interface Row {
  id: string; title: string; date: string; time: string | null; kind: Kind; status: Status; castId: string | null; castName: string | null;
  platforms: string[]; placement: string | null; mix: string | null; owner: string | null; phase: string | null;
}

const CHIPS = ["All", "Needs approval", "Late", "Approved", "Idea"] as const;
const short = (t: string) => t.split("·").pop()!.replace(/\s*\(.*$/, "").trim() || t;

export function PostsList({ rows, cast, today, readOnly, initial }: {
  rows: Row[]; cast: { id: string; name: string }[]; today: string; readOnly: boolean; initial: { cast?: string; phase?: string; status?: string };
}) {
  const open = useOpenPost();
  const [q, setQ] = useState("");
  const [chip, setChip] = useState<(typeof CHIPS)[number]>(initial.status === "late" ? "Late" : "All");
  const [castId, setCastId] = useState(initial.cast ?? "");
  const [tasks, setTasks] = useState(false);
  const [earlier, setEarlier] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ text: string; list?: string[] } | null>(null);

  const list = useMemo(() => rows.filter((r) => {
    if (!tasks && r.kind === "task") return false;
    if (!earlier && chip !== "Late" && r.date < addDays(today, -7)) return false;
    if (castId && r.castId !== castId) return false;
    if (initial.phase && r.phase !== initial.phase) return false;
    if (q && !`${r.title} ${r.castName ?? ""} ${r.owner ?? ""}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (chip === "Needs approval") return r.status === "Ready for approval";
    if (chip === "Late") return r.kind !== "task" && r.date <= addDays(today, 2) && !["Approved", "Scheduled", "Live", "Done"].includes(r.status);
    if (chip === "All") return true;
    return r.status === chip;
  }), [rows, q, chip, castId, tasks, earlier, today, initial.phase]);

  const groups = useMemo(() => {
    const m = new Map<string, Row[]>();
    list.forEach((r) => m.set(r.date, [...(m.get(r.date) ?? []), r]));
    return [...m.entries()];
  }, [list]);

  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const run = (to: Status) => start(async () => {
    const r = await transition([...sel], to);
    setMsg(r.ok ? { text: `Moved ${sel.size} to ${to}.` } : { text: r.error ?? "Some posts didn't move.", list: r.failures?.flatMap((f) => f.messages.map((m) => `${short(f.title)}: ${m}`)) });
    if (r.ok) setSel(new Set());
  });

  function exportCsv() {
    const head = ["Date", "Time", "Post", "Cast member", "Platforms", "Placement", "Mix", "Owner", "Status"];
    const esc = (v: string | null) => `"${(v ?? "").replace(/"/g, '""')}"`;
    const csv = [head.join(","), ...list.map((r) => [r.date, r.time ?? "", r.title, r.castName, r.platforms.join(" + "), r.placement, r.mix, r.owner, r.status].map((v) => esc(v as string | null)).join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `speaker-island-posts-${today}.csv`;
    a.click();
  }

  return (
    <div>
      <div className="flex gap-2 mb-3">
        <label className="relative flex-1">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <span className="sr-only">Search posts</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search posts, people, owners" className={clsx(field, "!pl-10")} />
        </label>
        <button onClick={exportCsv} className={clsx(btn.ghost, "!px-3.5")} aria-label="Export CSV"><Download size={17} /><span className="hidden md:inline">Export</span></button>
        <span className="hidden md:block"><NewPostButton cast={cast} readOnly={readOnly} /></span>
      </div>
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-3 -mx-4 px-4 md:mx-0 md:px-0 items-center">
        {CHIPS.map((c) => (
          <button key={c} aria-pressed={chip === c} onClick={() => setChip(c)}
            className={clsx("shrink-0 h-9 rounded-full px-4 text-[13px] font-semibold border", chip === c ? "bg-ink text-white border-ink" : "bg-surface border-line")}>{c}</button>
        ))}
        <select aria-label="Cast member" value={castId} onChange={(e) => setCastId(e.target.value)} className={clsx(field, "!w-auto !py-1.5 h-9 !text-[13px] shrink-0")}>
          <option value="">Everyone</option>
          {cast.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <label className="shrink-0 text-[13px] font-medium text-muted flex items-center gap-1.5"><input type="checkbox" checked={tasks} onChange={(e) => setTasks(e.target.checked)} className="size-4 accent-[var(--accent)]" /> Tasks</label>
        <label className="shrink-0 text-[13px] font-medium text-muted flex items-center gap-1.5"><input type="checkbox" checked={earlier} onChange={(e) => setEarlier(e.target.checked)} className="size-4 accent-[var(--accent)]" /> Earlier</label>
      </div>

      {msg && <div role="status" className="mb-3 rounded-xl bg-sun-soft px-4 py-3 text-sm text-[#6b4700]"><p className="font-medium">{msg.text}</p>{msg.list && <ul className="mt-1 list-disc pl-5">{msg.list.slice(0, 6).map((m) => <li key={m}>{m}</li>)}</ul>}</div>}

      {groups.length === 0 ? <Empty title="No posts match">Try clearing a filter.</Empty> : (
        <div className="space-y-5">
          {groups.map(([date, items]) => (
            <section key={date}>
              <h3 className={clsx("sticky top-0 z-10 -mx-4 px-4 md:mx-0 md:px-0 py-2 bg-bg/95 backdrop-blur text-[13px] font-bold uppercase tracking-[.08em]", date === today ? "text-accent" : "text-muted")}>
                {date === today ? "Today · " : ""}{fmtDate(date, { weekday: "long", month: "short", day: "numeric" })}
              </h3>
              <ul className="space-y-2">
                {items.map((r) => (
                  <li key={r.id} className={clsx("flex items-stretch rounded-2xl border bg-surface transition", sel.has(r.id) ? "border-accent ring-2 ring-accent/15" : "border-line")}>
                    {!readOnly && (
                      <label className="grid place-items-center w-12 shrink-0 cursor-pointer">
                        <span className="sr-only">Select {r.title}</span>
                        <input type="checkbox" checked={sel.has(r.id)} onChange={() => toggle(r.id)} className="size-5 accent-[var(--accent)]" />
                      </label>
                    )}
                    <button onClick={() => open(r.id)} className={clsx("row-link group flex-1 min-w-0 text-left py-3.5 pr-4 flex gap-3", readOnly && "pl-4")}>
                      <span className="mt-1.5"><KindDot kind={r.kind} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold leading-snug">{r.castName ? short(r.title) : r.title.replace(/^[^·]*·\s*/, "")}</span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
                          <span>{fmtTime(r.time)}</span>
                          {r.castName && <span>{r.castName}</span>}
                          <span>{KIND_META[r.kind].label}{r.placement && r.kind !== "task" ? ` · ${r.placement}` : ""}</span>
                          <Platforms list={r.platforms} />
                        </span>
                      </span>
                      <StatusBadge status={r.status} className="self-start" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {sel.size > 0 && (
        <div className="fixed z-30 inset-x-3 bottom-[76px] md:bottom-6 md:left-[calc(16rem+2.5rem)] md:right-auto md:w-[520px] rounded-2xl bg-ink text-white p-2.5 pl-4 flex items-center gap-2 shadow-xl" role="region" aria-label="Selected posts">
          <span className="text-sm font-semibold mr-auto">{sel.size} selected</span>
          <button disabled={pending} onClick={() => run("Ready for approval")} className="h-10 rounded-xl px-3.5 text-sm font-semibold bg-white/15 hover:bg-white/25">Submit</button>
          <button disabled={pending} onClick={() => run("Approved")} className="h-10 rounded-xl px-4 text-sm font-semibold bg-sun text-ink inline-flex items-center gap-1.5"><Check size={16} /> Approve</button>
          <button onClick={() => setSel(new Set())} className="h-10 rounded-xl px-3 text-sm text-white/70">Clear</button>
        </div>
      )}
      <div className="md:hidden fixed right-4 bottom-[84px] z-20" style={{ display: sel.size ? "none" : undefined }}>
        <NewPostButton cast={cast} readOnly={readOnly} label="New" />
      </div>
    </div>
  );
}
