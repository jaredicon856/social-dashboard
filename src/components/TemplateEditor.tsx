"use client";

import { useState, useTransition } from "react";
import clsx from "clsx";
import { Plus } from "lucide-react";
import { updateTemplateConfig } from "@/lib/actions";
import { addDays } from "@/lib/scheduling";
import { fmtDate } from "@/lib/ui";
import type { StepRow, TemplateRow } from "@/lib/types";
import { Platforms, btn, field } from "./ui";
import { StepEditor } from "./StepEditor";
import { useLabels } from "./LabelsContext";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function TemplateEditor({ template, steps, readOnly }: { template: TemplateRow; steps: StepRow[]; readOnly: boolean }) {
  const labels = useLabels();
  const phaseColor = Object.fromEntries(labels.phases.map((p) => [p.name, p.color]));
  const [editing, setEditing] = useState<{ step: StepRow | null; weekday?: number } | null>(null);
  const [anchor, setAnchor] = useState("");
  const organic = template.kind === "organic_week";
  const unit = template.kind === "cohort_reveal" ? "start" : "episode";
  const sorted = [...steps].sort((a, b) => (a.offset_days ?? 0) - (b.offset_days ?? 0) || a.position - b.position);

  return (
    <div className="space-y-5">
      {organic ? <OrganicConfig template={template} readOnly={readOnly} /> : (
        <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-surface p-4">
          <label className="block flex-1 min-w-[200px]"><span className="label">Preview with {unit === "episode" ? "an episode" : "a start"} date</span>
            <input type="date" value={anchor} onChange={(e) => setAnchor(e.target.value)} className={field} /></label>
          <p className="text-sm text-muted flex-[2] min-w-[200px]">Type a date to see where every step would land. Nothing is created.</p>
        </div>
      )}

      {organic ? (
        <ol className="grid gap-3 md:grid-cols-7">
          {DAYS.map((d, i) => {
            const day = steps.filter((s) => s.weekday === i);
            return (
              <li key={d} className="rounded-2xl border border-line bg-surface p-2.5 min-h-[120px]">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted px-1 mb-2">{d}</p>
                <div className="space-y-2">
                  {day.map((s) => (
                    <button key={s.id} onClick={() => setEditing({ step: s })} className="w-full text-left rounded-xl p-2.5 bg-surface2 border border-line hover:border-accent/50">
                      <span className="block text-[13px] font-semibold leading-snug">{s.post_type}</span>
                      <span className="block text-[11px] text-muted mt-0.5">{labels.placement[s.placement as keyof typeof labels.placement] ?? s.placement} · {labels.mix[s.mix as keyof typeof labels.mix] ?? s.mix}</span>
                      <span className="mt-1.5 block"><Platforms list={s.platforms} /></span>
                    </button>
                  ))}
                  {day.length === 0 && (
                    <button disabled={readOnly} onClick={() => setEditing({ step: null, weekday: i })} className="w-full rounded-xl border border-dashed border-line p-3 text-[12px] text-muted hover:border-accent hover:text-accent">
                      {i === 4 ? "Nothing on Friday. Add a post" : "Add a post"}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <ol className="relative space-y-2 pl-1">
          {sorted.map((s) => {
            const color = s.item_kind === "task" ? labels.kinds.task.color : phaseColor[s.phase ?? ""] ?? "var(--accent)";
            return (
              <li key={s.id}>
                <button onClick={() => setEditing({ step: s })} className="w-full text-left flex gap-3.5 rounded-2xl border border-line bg-surface p-3.5 hover:border-accent/50 active:scale-[.995] transition">
                  <span className="w-[68px] shrink-0 text-center">
                    <span className="block display text-xl font-semibold leading-none" style={{ color }}>{(s.offset_days ?? 0) > 0 ? "+" : ""}{(s.offset_days ?? 0) < 0 ? "−" : ""}{Math.abs(s.offset_days ?? 0)}</span>
                    <span className="block text-[10px] uppercase tracking-wider text-muted mt-1">{s.offset_days === 0 ? `${unit} day` : Math.abs(s.offset_days ?? 0) === 1 ? "day" : "days"}</span>
                    {anchor && <span className="block text-[11px] font-semibold mt-1.5">{fmtDate(addDays(anchor, s.offset_days ?? 0), { month: "short", day: "numeric" })}</span>}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white" style={{ background: color }}>{s.item_kind === "task" ? labels.kinds.task.label : s.post_type ?? "Post"}</span>
                      {s.phase && <span className="text-[11px] text-muted">{s.phase}</span>}
                      {s.optional && <span className="text-[11px] font-semibold text-[#8a5a05]">optional</span>}
                      {s.repeat_per_member && <span className="text-[11px] font-semibold text-accent">per cast member</span>}
                    </span>
                    <span className="block text-[14.5px] leading-snug">{s.step}</span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted">{s.owner_text}{s.platforms.length > 0 && s.item_kind === "post" && <Platforms list={s.platforms} />}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {!readOnly && !organic && <button onClick={() => setEditing({ step: null })} className={btn.primary}><Plus size={17} /> Add a step</button>}
      {editing && <StepEditor key={editing.step?.id ?? `new-${editing.weekday}`} template={template} step={editing.step} weekday={editing.weekday} readOnly={readOnly} onClose={() => setEditing(null)} />}
    </div>
  );
}

function OrganicConfig({ template, readOnly }: { template: TemplateRow; readOnly: boolean }) {
  const cfg = template.config as { start_week?: string; repeat_weeks?: number };
  const [start, setStart] = useState(cfg.start_week ?? "");
  const [weeks, setWeeks] = useState(cfg.repeat_weeks ?? 26);
  const [pending, run] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const monday = start && new Date(start + "T00:00:00Z").getUTCDay() === 1;
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] items-end">
        <label className="block"><span className="label">Starts the week of (a Monday)</span><input type="date" value={start} onChange={(e) => setStart(e.target.value)} disabled={readOnly} className={field} /></label>
        <label className="block"><span className="label">Repeats for (weeks)</span><input type="number" min={1} max={104} value={weeks} onChange={(e) => setWeeks(Number(e.target.value))} disabled={readOnly} className={field} /></label>
        <button disabled={pending || readOnly || !monday} className={clsx(btn.ink)} onClick={() => run(async () => { const r = await updateTemplateConfig(template.id, { start_week: start, repeat_weeks: weeks }); setMsg(r.ok ? "Saved for new plans." : r.error ?? ""); })}>Save</button>
      </div>
      <p className={clsx("mt-2 text-sm", start && !monday ? "text-hot font-semibold" : "text-muted")}>{start && !monday ? "That date isn't a Monday." : msg ?? "The weekly rhythm repeats from this week. The live organic schedule doesn't change when you edit this."}</p>
    </div>
  );
}
