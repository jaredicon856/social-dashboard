import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Circle, CircleCheck, ChevronRight } from "lucide-react";
import { loadWorkspace } from "@/lib/data";
import { diffDays } from "@/lib/scheduling";
import { cohortLabel, fmtDate, fmtTime, todayIso } from "@/lib/ui";
import { CohortControls } from "@/components/SeasonTools";
import { ManageItem } from "@/components/ManageItem";
import { OpenPost } from "@/components/OpenPost";
import { Card, Empty, Platforms, StatusBadge } from "@/components/ui";

export default async function CohortPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const w = await loadWorkspace();
  const c = w.cohorts.find((x) => x.id === id);
  if (!c) notFound();
  const season = w.seasons.find((s) => s.id === c.season_id);
  const today = todayIso();
  const members = w.cast.filter((m) => m.cohort_id === c.id);
  const posts = w.posts.filter((p) => p.cohort_id === c.id).sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
  const days = c.start_date ? diffDays(c.start_date, today) : null;
  const done = (s: string) => ["Done", "Live"].includes(s);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link href="/seasons" className="inline-flex items-center gap-1 text-sm font-semibold text-muted"><ChevronLeft size={16} /> Seasons</Link>
        <ManageItem target="cohort" id={c.id} name={c.name} readOnly={w.readOnly} backTo="/seasons" />
      </div>
      <Card className="brand-grad text-white border-0 p-5 md:p-7">
        <p className="text-[11px] font-bold uppercase tracking-[.14em] text-white/70">{season?.name}</p>
        <h1 className="display text-[34px] md:text-[44px] font-semibold leading-tight">{cohortLabel(season, c)}</h1>
        <div className="mt-3 flex flex-wrap gap-x-8 gap-y-2">
          <div><p className="text-white/70 text-xs font-semibold uppercase tracking-wider">Starts</p><p className="display text-2xl font-semibold">{c.start_date ? fmtDate(c.start_date, { weekday: "long", month: "long", day: "numeric", year: "numeric" }) : "Not set"}</p></div>
          {days !== null && <div><p className="text-white/70 text-xs font-semibold uppercase tracking-wider">{days >= 0 ? "Countdown" : "Started"}</p><p className="display text-2xl font-semibold">{Math.abs(days)} days {days >= 0 ? "to go" : "ago"}</p></div>}
          <div><p className="text-white/70 text-xs font-semibold uppercase tracking-wider">Cast</p><p className="display text-2xl font-semibold">{members.length}</p></div>
        </div>
      </Card>

      <CohortControls cohortId={c.id} startDate={c.start_date} confirmed={c.start_date_confirmed} weekdays={w.settings.reveal_weekdays} memberCount={members.length} readOnly={w.readOnly} />

      <section>
        <h2 className="display text-2xl font-semibold mb-3">Cast in this cohort</h2>
        {members.length === 0 ? <Empty title="No cast members yet">Add people from the Cast page and choose this cohort. Their reveals then fill the schedule.</Empty> : (
          <ul className="flex flex-wrap gap-2">
            {members.map((m) => <li key={m.id}><Link href={`/cast/${m.id}`} className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface pl-1.5 pr-4 text-sm font-semibold"><span className="grid size-7 place-items-center rounded-full bg-accent-soft text-accent text-xs">{m.name[0]}</span>{m.name}</Link></li>)}
          </ul>
        )}
      </section>

      <section>
        <h2 className="display text-2xl font-semibold mb-3">Reveal schedule</h2>
        {posts.length === 0 ? <Empty title="Nothing scheduled">Set a start date, then build the schedule.</Empty> : (
          <Card className="divide-y divide-line">
            {posts.map((p) => {
              const task = p.item_kind === "task";
              return (
                <OpenPost key={p.id} id={p.id} className="row-link group w-full text-left flex items-start gap-3 p-4 md:px-5">
                  <span className="mt-0.5 shrink-0 text-accent">{done(p.status) ? <CircleCheck size={20} /> : <Circle size={20} className="text-line" />}</span>
                  <span className="min-w-0 flex-1">
                    <span className={task ? "block text-[15px] text-ink/80" : "block font-semibold leading-snug"}>{task ? p.title : p.title.replace(/\s*\(.*$/, "")}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span className={p.scheduled_date < today && !done(p.status) ? "text-hot font-semibold" : ""}>{fmtDate(p.scheduled_date)}{!task && ` · ${fmtTime(p.scheduled_time)}`}</span>
                      {task ? <span>Task · {p.owner_text}</span> : <Platforms list={w.platforms.filter((x) => x.post_id === p.id).map((x) => x.platform)} />}
                    </span>
                  </span>
                  {!task && <StatusBadge status={p.status} className="self-start" />}
                  <ChevronRight size={18} className="shrink-0 self-center text-black/20 transition group-hover:translate-x-0.5 group-hover:text-accent" aria-hidden />
                </OpenPost>
              );
            })}
          </Card>
        )}
      </section>
    </div>
  );
}
