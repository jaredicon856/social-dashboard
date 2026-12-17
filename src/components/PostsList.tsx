"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import clsx from "clsx";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, Download, Film, LayoutGrid, List as ListIcon, CalendarDays, Search, Users, ThumbsDown, Trash2, X } from "lucide-react";
import { bulkEdit, deletePosts, rejectPosts, transition } from "@/lib/actions";
import { addDays, type Status } from "@/lib/scheduling";
import { fmtDate, fmtTime, type Kind } from "@/lib/ui";
import { useLabels } from "./LabelsContext";
import { useOpenPost, usePostId } from "./OpenPost";
import { KindDot, Platforms, StatusBadge, btn, field, Empty } from "./ui";
import { NewPostButton } from "./CreatePost";
import { CalendarView } from "./CalendarView";
import { ConfirmDelete } from "./ConfirmDelete";
import { useSignedUrls } from "./MediaManager";
import { KIND_META, PLATFORM_LABEL } from "@/lib/ui";
import type { MediaRow } from "@/lib/types";

export interface Row {
  id: string; title: string; date: string; time: string | null; kind: Kind; status: Status; castId: string | null; castName: string | null;
  platforms: string[]; placement: string | null; mix: string | null; owner: string | null; phase: string | null; thumb?: MediaRow | null; scope?: "cast" | "internal";
}

const CHIPS = ["All", "Needs approval", "Late", "Approved", "Idea"] as const;
type View = "list" | "grid" | "calendar";
const short = (t: string) => t.split("·").pop()!.replace(/\s*\(.*$/, "").trim() || t;

export function PostsList({ rows, cast, today, readOnly, initial, internal, peopleHref, showScope }: {
  rows: Row[]; cast: { id: string; name: string }[]; today: string; readOnly: boolean; initial: { cast?: string; phase?: string; status?: string; view?: string; scope?: string }; internal?: boolean; showScope?: boolean; peopleHref?: string;
}) {
  const open = useOpenPost();
  const openId = usePostId();
  const prevId = useRef<string | null>(null);
  // Bring the post you just made (or opened) into view behind the panel, then flash it when the panel closes so you see where it landed.
  useEffect(() => {
    const row = (id: string | null) => (id ? document.querySelector<HTMLElement>(`[data-post-row="${id}"]`) : null);
    if (openId) row(openId)?.scrollIntoView({ block: "center", behavior: "smooth" });
    else if (prevId.current) {
      const el = row(prevId.current);
      el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      el?.animate([{ boxShadow: "0 0 0 4px rgba(142,59,144,.55)" }, { boxShadow: "0 0 0 4px rgba(142,59,144,.55)", offset: 0.6 }, { boxShadow: "0 0 0 0 rgba(142,59,144,0)" }], { duration: 2600, easing: "ease-out" });
    }
    prevId.current = openId;
  }, [openId, rows]);
  const labels = useLabels();
  const [q, setQ] = useState("");
  const [chip, setChip] = useState<(typeof CHIPS)[number]>(initial.status === "late" ? "Late" : "All");
  const [castId, setCastId] = useState(initial.cast ?? "");
  const [view, setView] = useState<View>(initial.view === "grid" || initial.view === "calendar" ? initial.view : "list");
  const [platform, setPlatform] = useState("");
  const [scope, setScope] = useState<"" | "cast" | "internal">(initial.scope === "cast" || initial.scope === "internal" ? initial.scope : "");
  const [tasks, setTasks] = useState(false);
  const [earlier, setEarlier] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [sort, setSort] = useState<"date" | "status" | "cast" | "owner">("date");
  const [bulk, setBulk] = useState<null | "reject" | "owner" | "date">(null);
  const [bulkVal, setBulkVal] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ text: string; list?: string[] } | null>(null);
  // A confirmation fades on its own. Lists of problems stay until dismissed.
  useEffect(() => { if (!msg || msg.list) return; const t = setTimeout(() => setMsg(null), 5000); return () => clearTimeout(t); }, [msg]);

  const list = useMemo(() => rows.filter((r) => {
    if (!tasks && r.kind === "task") return false;
    if (!earlier && chip !== "Late" && r.date < addDays(today, -7)) return false;
    if (castId && r.castId !== castId) return false;
    if (platform && !r.platforms.includes(platform)) return false;
    if (scope && r.scope !== scope) return false;
    if (initial.phase && r.phase !== initial.phase) return false;
    if (q && !`${r.title} ${r.castName ?? ""} ${r.owner ?? ""}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (chip === "Needs approval") return r.status === "Ready for approval";
    if (chip === "Late") return r.kind !== "task" && r.date <= addDays(today, 2) && !["Approved", "Scheduled", "Live", "Done"].includes(r.status);
    if (chip === "All") return true;
    return r.status === chip;
  }), [rows, q, chip, castId, platform, scope, tasks, earlier, today, initial.phase]);

  const groups = useMemo(() => {
    const keyOf = (r: Row) => sort === "date" ? r.date : sort === "status" ? r.status : sort === "cast" ? r.castName ?? "No cast member" : r.owner ?? "No owner";
    // Newest work first: what needs a reviewer, then what is approved, with finished and idle posts last.
    const PRIORITY = ["Ready for approval", "Approved", "Scheduled", "Live", "In progress", "Idea", "Done"];
    const order = (k: string) => sort === "status" ? String(PRIORITY.indexOf(k)).padStart(2, "0") : k;
    const m = new Map<string, Row[]>();
    list.forEach((r) => m.set(keyOf(r), [...(m.get(keyOf(r)) ?? []), r]));
    return [...m.entries()].sort((a, b) => order(a[0]).localeCompare(order(b[0])));
  }, [list, sort]);

  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const run = (to: Status) => start(async () => {
    const r = await transition([...sel], to);
    setMsg(r.ok ? { text: `Moved ${sel.size} to ${to}.` } : { text: r.error ?? "Some posts didn't move.", list: r.failures?.flatMap((f) => f.messages.map((m) => `${short(f.title)}: ${m}`)) });
    if (r.ok) setSel(new Set());
  });

  const removeSelected = () => start(async () => {
    const n = sel.size;
    const r = await deletePosts([...sel]);
    setConfirmDel(false);
    setMsg(r.ok ? { text: `Deleted ${n} post${n === 1 ? "" : "s"}.` } : { text: r.error ?? "Couldn't delete." });
    if (r.ok) setSel(new Set());
  });

  const applyBulk = () => start(async () => {
    const ids = [...sel];
    const r = bulk === "reject" ? await rejectPosts(ids, bulkVal) : bulk === "owner" ? await bulkEdit(ids, { owner: bulkVal }) : await bulkEdit(ids, { date: bulkVal });
    setMsg(r.ok ? { text: bulk === "reject" ? `Sent ${ids.length} back.` : bulk === "owner" ? `Reassigned ${ids.length}.` : `Moved ${ids.length}.` } : { text: r.error ?? "Couldn't do that." });
    if (r.ok) { if (bulk === "reject") setSel(new Set()); setBulk(null); setBulkVal(""); }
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
        <div className="flex rounded-xl border border-line bg-surface p-0.5 shrink-0" role="group" aria-label="View">
          {peopleHref && <Link href={peopleHref} className="h-10 px-3 rounded-[10px] text-[13px] font-semibold inline-flex items-center gap-1.5 text-muted"><Users size={16} /><span className="hidden md:inline">People</span></Link>}
          {([["list", ListIcon, "List"], ["grid", LayoutGrid, "Grid"], ["calendar", CalendarDays, "Calendar"]] as const).map(([v, Icon, l]) => (
            <button key={v} aria-pressed={view === v} onClick={() => setView(v)} className={clsx("h-10 px-3 rounded-[10px] text-[13px] font-semibold inline-flex items-center gap-1.5", view === v ? "bg-ink text-white" : "text-muted")}>
              <Icon size={16} /><span className="hidden md:inline">{l}</span>
            </button>
          ))}
        </div>
        <button onClick={exportCsv} className={clsx(btn.ghost, "!px-3.5")} aria-label="Export CSV"><Download size={17} /><span className="hidden md:inline">Export</span></button>
        <span className="hidden md:block"><NewPostButton cast={cast} readOnly={readOnly} /></span>
      </div>
      {showScope && (
        <div className="mb-3 inline-flex rounded-xl border border-line bg-surface p-0.5" role="group" aria-label="Which posts">
          {([["", "All posts"], ["cast", "Cast"], ["internal", "Internal"]] as const).map(([v, l]) => (
            <button key={v} aria-pressed={scope === v} onClick={() => setScope(v)} className={clsx("h-9 px-4 rounded-[10px] text-[13px] font-semibold", scope === v ? "bg-ink text-white" : "text-muted")}>{l}</button>
          ))}
        </div>
      )}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-3 -mx-4 px-4 md:mx-0 md:px-0 items-center">
        {CHIPS.map((c) => (
          <button key={c} aria-pressed={chip === c} onClick={() => setChip(c)}
            className={clsx("shrink-0 h-9 rounded-full px-4 text-[13px] font-semibold border", chip === c ? "bg-ink text-white border-ink" : "bg-surface border-line")}>{c}</button>
        ))}
        {internal
          ? <select aria-label="Platform" value={platform} onChange={(e) => setPlatform(e.target.value)} className={clsx(field, "!w-auto !py-1.5 h-9 !text-[13px] shrink-0")}>
              <option value="">All platforms</option>
              {["instagram", "facebook", "youtube", "linkedin"].map((p) => <option key={p} value={p}>{PLATFORM_LABEL[p] ?? p}</option>)}
            </select>
          : <select aria-label="Cast member" value={castId} onChange={(e) => setCastId(e.target.value)} className={clsx(field, "!w-auto !py-1.5 h-9 !text-[13px] shrink-0")}>
              <option value="">Everyone</option>
              {cast.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>}
        <select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className={clsx(field, "!w-auto !py-1.5 h-9 !text-[13px] shrink-0")}>
          <option value="date">Sort: date</option><option value="status">Sort: status</option><option value="cast">Sort: cast member</option><option value="owner">Sort: owner</option>
        </select>
        <label className="shrink-0 text-[13px] font-medium text-muted flex items-center gap-1.5"><input type="checkbox" checked={tasks} onChange={(e) => setTasks(e.target.checked)} className="size-4 accent-[var(--accent)]" /> Tasks</label>
        <label className="shrink-0 text-[13px] font-medium text-muted flex items-center gap-1.5"><input type="checkbox" checked={earlier} onChange={(e) => setEarlier(e.target.checked)} className="size-4 accent-[var(--accent)]" /> Earlier</label>
      </div>

      {msg && <div role="status" className="fixed inset-x-4 top-4 z-40 flex items-start gap-3 rounded-xl border border-[#ecd9a8] bg-sun-soft px-4 py-3 text-sm text-[#6b4700] shadow-lg md:inset-x-auto md:right-10 md:w-[460px]"><div className="flex-1"><p className="font-medium">{msg.text}</p>{msg.list && <ul className="mt-1 list-disc pl-5">{msg.list.slice(0, 6).map((m) => <li key={m}>{m}</li>)}</ul>}</div><button type="button" onClick={() => setMsg(null)} aria-label="Dismiss" className="grid size-6 shrink-0 place-items-center rounded-full hover:bg-black/10"><X size={14} /></button></div>}

      {view === "grid" ? <PostGrid groups={groups} sort={sort} today={today} open={open} /> : view === "calendar" ? (
        <CalendarView posts={list.map((r) => ({ id: r.id, title: r.title, date: r.date, time: r.time, kind: r.kind, status: r.status, castId: r.castId, platforms: r.platforms, locked: false }))}
          cast={cast} today={today} readOnly={readOnly} lockCast={castId || undefined} />
      ) : groups.length === 0 ? <Empty title="No posts match">Try clearing a filter.</Empty> : (
        <div className="space-y-5">
          {groups.map(([date, items]) => (
            <section key={date}>
              <h3 className={clsx("sticky top-0 z-10 -mx-4 px-4 md:mx-0 md:px-0 py-2 bg-bg/95 backdrop-blur text-[13px] font-bold uppercase tracking-[.08em]", sort === "date" && date === today ? "text-accent" : "text-muted")}>
                {sort === "date" ? <>{date === today ? "Today · " : ""}{fmtDate(date, { weekday: "long", month: "short", day: "numeric" })}</> : <>{date} · {items.length}</>}
              </h3>
              <ul className="space-y-2">
                {items.map((r) => (
                  <li key={r.id} data-post-row={r.id} className={clsx("flex items-stretch rounded-2xl border bg-surface transition", sel.has(r.id) ? "border-accent ring-2 ring-accent/15" : "border-line")}>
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
                          {r.owner && <span>· {r.owner}</span>}
                          <span>{labels.kinds[r.kind].label}{r.placement && r.kind !== "task" ? ` · ${r.placement}` : ""}</span>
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

      <ConfirmDelete open={confirmDel} onOpenChange={setConfirmDel} busy={pending} what={`${sel.size} ${sel.size === 1 ? "post" : "posts"} and their files will be removed.`} onConfirm={removeSelected} />
      {sel.size > 0 && (
        <div className="fixed z-30 inset-x-3 bottom-[76px] md:inset-x-auto md:bottom-6 md:left-[calc(50%+8rem)] md:-translate-x-1/2 md:w-[min(720px,calc(100vw-20rem))] rounded-2xl bg-ink text-white p-2.5 pl-5 shadow-[0_12px_40px_rgba(20,18,31,.35)] ring-1 ring-white/10 space-y-2" role="region" aria-label="Selected posts">
          {bulk && (
            <form className="flex flex-wrap items-center gap-2 pt-1" onSubmit={(e) => { e.preventDefault(); applyBulk(); }}>
              {bulk === "date"
                ? <input type="date" required autoFocus value={bulkVal} onChange={(e) => setBulkVal(e.target.value)} aria-label="Move to date" className="h-10 flex-1 rounded-xl bg-white px-3 text-sm text-ink" />
                : <input required autoFocus value={bulkVal} onChange={(e) => setBulkVal(e.target.value)} aria-label={bulk === "reject" ? "Reason" : "New owner"}
                    placeholder={bulk === "reject" ? "Why are they going back? (required)" : "New owner, for example Miah"} className="h-10 min-w-[200px] flex-1 rounded-xl bg-white px-3 text-sm text-ink placeholder:text-muted" />}
              <button disabled={pending || (bulk === "reject" && !bulkVal.trim())} className="h-10 rounded-xl bg-sun px-4 text-sm font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-40">{bulk === "reject" ? "Send back" : bulk === "owner" ? "Reassign" : "Move"}</button>
              <button type="button" onClick={() => { setBulk(null); setBulkVal(""); }} className="h-10 rounded-xl px-3 text-sm text-white/70">Cancel</button>
            </form>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-auto text-sm font-semibold">{sel.size} selected</span>
            <button disabled={pending} onClick={() => run("Ready for approval")} className="h-10 rounded-xl px-3.5 text-sm font-semibold bg-white/15 hover:bg-white/25 disabled:opacity-40">Submit</button>
            <button disabled={pending} onClick={() => run("Approved")} className="h-10 rounded-xl px-4 text-sm font-semibold bg-sun text-ink inline-flex items-center gap-1.5"><Check size={16} /> Approve</button>
            <button disabled={pending} onClick={() => setBulk("reject")} className="h-10 rounded-xl px-3.5 text-sm font-semibold bg-white/15 hover:bg-white/25 inline-flex items-center gap-1.5"><ThumbsDown size={15} /> Reject</button>
            <button disabled={pending} onClick={() => setBulk("owner")} className="h-10 rounded-xl px-3 text-sm font-semibold bg-white/15 hover:bg-white/25">Owner</button>
            <button disabled={pending} onClick={() => setBulk("date")} className="h-10 rounded-xl px-3 text-sm font-semibold bg-white/15 hover:bg-white/25">Date</button>
            <button disabled={pending} onClick={() => setConfirmDel(true)} aria-label="Delete selected" className="h-10 rounded-xl px-3 text-sm font-semibold bg-white/15 hover:bg-white/25 inline-flex items-center"><Trash2 size={15} /></button>
            <button onClick={() => { setSel(new Set()); setBulk(null); setConfirmDel(false); }} className="h-10 rounded-xl px-3 text-sm text-white/70">Clear</button>
          </div>
        </div>
      )}
      <div className="md:hidden fixed right-4 bottom-[84px] z-20" style={{ display: sel.size ? "none" : undefined }}>
        <NewPostButton cast={cast} readOnly={readOnly} label="New" />
      </div>
    </div>
  );
}

/** Instagram-style grid: newest first, three across, cover image or a colored title tile. */
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const mondayOf = (d: string) => addDays(d, -((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7));

function PostGrid({ groups, sort, today, open }: { groups: [string, Row[]][]; sort: string; today: string; open: (id: string) => void }) {
  const labels = useLabels();
  const files = useMemo(() => groups.flatMap(([, items]) => items.flatMap((r) => (r.thumb ? [r.thumb] : []))), [groups]);
  const urlOf = useSignedUrls(files);
  // By date: one week at a time, a column per day, so nothing scrolls sideways.
  const [monday, setMonday] = useState(() => mondayOf(today));
  const byDay = useMemo(() => new Map(groups), [groups]);
  const weekCount = DOW.reduce((n, _, i) => n + (byDay.get(addDays(monday, i))?.length ?? 0), 0);
  if (!groups.length) return <Empty title="No posts match">Try clearing a filter.</Empty>;

  const Tile = ({ r, small }: { r: Row; small?: boolean }) => {
    const url = r.thumb ? urlOf(r.thumb) : null;
    const vid = r.thumb && (r.thumb.kind === "video" || (r.thumb.mime ?? "").startsWith("video/"));
    const color = KIND_META[r.kind].color;
    const media = url && r.thumb?.storage_path;
    return (
      <button onClick={() => open(r.id)} aria-label={r.title} data-post-row={r.id} className="group flex w-full flex-col overflow-hidden rounded-xl border border-line bg-surface text-left transition hover:border-accent/40 active:scale-[.995]">
        {media && (
          <span className="relative block aspect-[4/3] w-full bg-surface2">
            {vid
              ? <video src={`${url}#t=0.1`} muted playsInline preload="metadata" className="size-full object-cover" />
              // eslint-disable-next-line @next/next/no-img-element
              : <img src={url} alt="" className="size-full object-cover" />}
            {vid && <Film size={16} className="absolute right-2 top-2 text-white drop-shadow" />}
          </span>
        )}
        <span className="flex flex-1 flex-col gap-1.5 p-2.5" style={media ? undefined : { borderTop: `3px solid ${color}` }}>
          <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider" style={{ color }}>
            <KindDot kind={r.kind} /> <span className="truncate">{labels.kinds[r.kind].label}</span>
          </span>
          <span className={clsx("font-semibold leading-snug", small ? "line-clamp-3 text-[13px]" : "line-clamp-2 text-[14px]")}>{short(r.title)}</span>
          <span className="truncate text-[11px] text-muted">{r.castName ? `${r.castName} · ` : ""}{fmtTime(r.time)}</span>
          <StatusBadge status={r.status} className="self-start" />
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-6">
      {sort === "date" && (
        <section className="hidden md:block">
          <div className="mb-3 flex items-center gap-2">
            <h3 className="mr-auto text-[13px] font-bold uppercase tracking-[.08em] text-muted">Week of {fmtDate(monday, { month: "long", day: "numeric", year: "numeric" })} · {weekCount} {weekCount === 1 ? "post" : "posts"}</h3>
            <button aria-label="Previous week" onClick={() => setMonday(addDays(monday, -7))} className={clsx(btn.small, "w-9 !px-0")}><ChevronLeft size={18} /></button>
            <button onClick={() => setMonday(mondayOf(today))} className={btn.small}>This week</button>
            <button aria-label="Next week" onClick={() => setMonday(addDays(monday, 7))} className={clsx(btn.small, "w-9 !px-0")}><ChevronRight size={18} /></button>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {DOW.map((name, i) => {
              const d = addDays(monday, i);
              const items = byDay.get(d) ?? [];
              return (
                <div key={d} className={clsx("min-h-[220px] min-w-0 rounded-xl p-1.5", d === today ? "bg-accent-soft/60" : "bg-surface2/50")}>
                  <p className={clsx("px-1 pb-1.5 pt-0.5 text-[11px] font-bold uppercase tracking-wider", d === today ? "text-accent" : "text-muted")}>{name} <span className="font-semibold">{fmtDate(d, { month: "short", day: "numeric" })}</span></p>
                  <div className="space-y-1.5">{items.map((r) => <Tile key={r.id} r={r} small />)}</div>
                </div>
              );
            })}
          </div>
          {weekCount === 0 && <p className="mt-3 text-center text-sm text-muted">Nothing planned this week. Use the arrows to find the next one.</p>}
        </section>
      )}
      <div className={clsx("space-y-5", sort === "date" && "md:hidden")}>
        {groups.map(([key, items]) => (
          <section key={key}>
            <h3 className={clsx("sticky top-0 z-10 -mx-4 px-4 md:mx-0 md:px-0 py-2 bg-bg/95 backdrop-blur text-[13px] font-bold uppercase tracking-[.08em]", sort === "date" && key === today ? "text-accent" : "text-muted")}>
              {sort === "date" ? <>{key === today ? "Today · " : ""}{fmtDate(key, { weekday: "long", month: "short", day: "numeric" })}</> : <>{key} · {items.length}</>}
            </h3>
            <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-4 xl:grid-cols-5" aria-label="Post grid">
              {items.map((r) => <li key={r.id}><Tile r={r} /></li>)}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
