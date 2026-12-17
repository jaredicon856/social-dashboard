"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { movePost } from "@/lib/actions";
import { KIND_META, fmtDate, fmtTime, type Kind } from "@/lib/ui";
import { useOpenPost } from "./OpenPost";
import { CreatePost } from "./CreatePost";
import { KindDot, Platforms, StatusBadge, btn, field } from "./ui";
import { useLabels } from "./LabelsContext";

export interface CalPost {
  id: string; title: string; date: string; time: string | null; kind: Kind; status: string; castId: string | null; platforms: string[]; locked: boolean; scope?: "cast" | "internal";
}

const short = (t: string) => t.split("·").pop()!.replace(/\s*\(.*$/, "").trim() || t;
const KINDS = Object.keys(KIND_META) as Kind[];

export function CalendarView({ posts, cast, today, readOnly, lockCast, showScope }: { posts: CalPost[]; cast: { id: string; name: string }[]; today: string; readOnly: boolean; lockCast?: string; showScope?: boolean }) {
  const ref = useRef<FullCalendar>(null);
  const open = useOpenPost();
  const labels = useLabels();
  const [view, setView] = useState<"dayGridMonth" | "timeGridWeek">("dayGridMonth");
  const [title, setTitle] = useState("");
  const [desktop, setDesktop] = useState(true);
  const [selected, setSelected] = useState(today);
  const [off, setOff] = useState<Set<Kind>>(new Set(["task"]));
  const [castId, setCastId] = useState("");
  const [scope, setScope] = useState<"" | "cast" | "internal">("");
  const [status, setStatus] = useState("");
  const [creating, setCreating] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const on = () => setDesktop(mq.matches);
    on(); mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const shown = useMemo(() => posts.filter((p) => !off.has(p.kind) && (!castId || p.castId === castId) && (!scope || p.scope === scope) && (!status || p.status === status)), [posts, off, castId, scope, status]);
  const events = useMemo(() => shown.map((p) => ({
    id: p.id, title: short(p.title), start: p.time ? `${p.date}T${p.time.slice(0, 5)}` : p.date, allDay: !p.time,
    extendedProps: p, editable: !readOnly && desktop,
  })), [shown, readOnly, desktop]);
  const dayPosts = shown.filter((p) => p.date === selected);
  const api = () => ref.current!.getApi();

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <h2 className="display text-[26px] font-semibold mr-auto">{title}</h2>
        <div className="flex rounded-xl border border-line bg-surface p-0.5" role="group" aria-label="View">
          {([["dayGridMonth", "Month"], ["timeGridWeek", "Week"]] as const).map(([v, l]) => (
            <button key={v} aria-pressed={view === v} onClick={() => { setView(v); api().changeView(v); }}
              className={clsx("h-9 px-4 rounded-[10px] text-[13px] font-semibold", view === v ? "bg-ink text-white" : "text-muted")}>{l}</button>
          ))}
        </div>
        <div className="flex gap-1">
          <button aria-label="Previous" onClick={() => api().prev()} className={clsx(btn.small, "w-9 !px-0")}><ChevronLeft size={18} /></button>
          <button onClick={() => { api().today(); setSelected(today); }} className={btn.small}>Today</button>
          <button aria-label="Next" onClick={() => api().next()} className={clsx(btn.small, "w-9 !px-0")}><ChevronRight size={18} /></button>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-3 -mx-4 px-4 md:mx-0 md:px-0 items-center">
        {KINDS.map((k) => (
          <button key={k} aria-pressed={!off.has(k)} onClick={() => setOff((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; })}
            className={clsx("shrink-0 h-9 rounded-full px-3.5 text-[13px] font-semibold border inline-flex items-center gap-2 transition", off.has(k) ? "bg-transparent border-line text-muted/70 line-through" : "bg-surface border-line")}>
            <KindDot kind={k} /> {labels.kinds[k].label}
          </button>
        ))}
        {showScope && (
          <div className="flex shrink-0 rounded-xl border border-line bg-surface p-0.5" role="group" aria-label="Which posts">
            {([["", "All posts"], ["cast", "Cast"], ["internal", "Internal"]] as const).map(([v, l]) => (
              <button key={v} aria-pressed={scope === v} onClick={() => setScope(v)} className={clsx("h-8 px-3.5 rounded-[10px] text-[13px] font-semibold", scope === v ? "bg-ink text-white" : "text-muted")}>{l}</button>
            ))}
          </div>
        )}
        {lockCast === undefined && <select aria-label="Cast member" value={castId} onChange={(e) => setCastId(e.target.value)} className={clsx(field, "!w-auto !py-1.5 h-9 !text-[13px] shrink-0")}>
          <option value="">Everyone</option>
          {cast.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>}
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className={clsx(field, "!w-auto !py-1.5 h-9 !text-[13px] shrink-0")}>
          <option value="">Any status</option>
          {["Idea", "In progress", "Ready for approval", "Approved", "Scheduled", "Live", "Done"].map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>

      <div className="rounded-[var(--radius)] border border-line bg-surface p-1 md:p-2 overflow-hidden">
        <FullCalendar
          ref={ref}
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          initialDate={today}
          firstDay={1}
          height="auto"
          headerToolbar={false}
          events={events}
          datesSet={(a) => setTitle(a.view.title)}
          dayMaxEvents={desktop ? 3 : false}
          eventDisplay={desktop ? "block" : "list-item"}
          editable={!readOnly && desktop}
          eventDurationEditable={false}
          nowIndicator
          allDaySlot
          slotMinTime="07:00:00"
          slotMaxTime="23:00:00"
          dayCellClassNames={(a) => (a.date.toISOString().slice(0, 10) === selected && !desktop ? ["fc-day-selected"] : [])}
          dateClick={(a) => (desktop ? !readOnly && setCreating(a.dateStr.slice(0, 10)) : setSelected(a.dateStr.slice(0, 10)))}
          eventClick={(a) => { a.jsEvent.preventDefault(); open(a.event.id); }}
          eventDrop={async (a) => {
            const r = await movePost(a.event.id, a.event.startStr.slice(0, 10));
            if (!r.ok) { a.revert(); setToast(r.error ?? "Couldn't move it."); } else setToast("Moved. The date is now locked to this day.");
            setTimeout(() => setToast(null), 3500);
          }}
          eventContent={(a) => {
            const p = a.event.extendedProps as CalPost;
            const c = KIND_META[p.kind].color;
            if (!desktop) return <span className="block size-2 rounded-full" style={{ background: c }} />;
            const done = ["Approved", "Scheduled", "Live", "Done"].includes(p.status);
            return (
              <div className="flex items-center gap-1.5 overflow-hidden rounded-md py-[3px] pl-1.5 pr-1.5 text-[12px] leading-tight"
                style={{ background: `color-mix(in srgb, ${c} 13%, white)`, borderLeft: `3px solid ${c}`, color: "var(--ink)", opacity: p.kind === "task" ? 0.75 : 1 }}>
                <span className="truncate font-medium">{p.time && a.view.type === "dayGridMonth" ? <span className="text-muted mr-1">{fmtTime(p.time).replace(":00", "").replace(" ", "").toLowerCase()}</span> : null}{a.event.title}</span>
                <span aria-label={p.status} className="ml-auto size-1.5 rounded-full shrink-0" style={{ background: done ? "#2f8f3f" : p.status === "Ready for approval" ? "var(--sun)" : "#c9c3b4" }} />
              </div>
            );
          }}
        />
      </div>

      {toast && <p role="status" className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 z-50 rounded-full bg-ink text-white px-5 py-2.5 text-sm shadow-lg">{toast}</p>}

      {!desktop && (
        <section className="mt-5" aria-label="Selected day">
          <div className="flex items-center justify-between mb-2">
            <h3 className="display text-xl font-semibold">{fmtDate(selected, { weekday: "long", month: "long", day: "numeric" })}</h3>
            {!readOnly && <button onClick={() => setCreating(selected)} className={btn.small}><Plus size={14} /> Add</button>}
          </div>
          {dayPosts.length === 0 ? <p className="text-sm text-muted rounded-2xl border border-dashed border-line px-4 py-6 text-center">Nothing planned this day.</p> : (
            <ul className="space-y-2">
              {dayPosts.map((p) => (
                <li key={p.id}>
                  <button onClick={() => open(p.id)} className="w-full text-left rounded-2xl bg-surface border border-line p-3.5 flex gap-3 active:scale-[.995]">
                    <span className="w-1 rounded-full self-stretch" style={{ background: KIND_META[p.kind].color }} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11px] font-bold uppercase tracking-wider" style={{ color: KIND_META[p.kind].color }}>{fmtTime(p.time)} · {labels.kinds[p.kind].label}</span>
                      <span className="block font-semibold leading-snug mt-0.5">{short(p.title)}</span>
                      <span className="mt-1.5 flex items-center gap-2"><Platforms list={p.platforms} /></span>
                    </span>
                    <StatusBadge status={p.status} className="self-start" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <CreatePost open={creating !== null} onOpenChange={(o) => !o && setCreating(null)} date={creating ?? undefined} cast={cast} readOnly={readOnly} />
    </div>
  );
}
