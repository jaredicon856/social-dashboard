import Link from "next/link";
import { loadWorkspace } from "@/lib/data";
import { diffDays } from "@/lib/scheduling";
import { cohortLabel, fmtDate, todayIso } from "@/lib/ui";
import { AddCast } from "@/components/AddCast";
import { Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "Cast" };

export default async function CastPage() {
  const w = await loadWorkspace();
  const today = todayIso();
  const groups = w.seasons.map((s) => ({
    season: s,
    cohorts: w.cohorts.filter((c) => c.season_id === s.id).map((c) => ({ cohort: c, members: w.cast.filter((m) => m.cohort_id === c.id) })),
    loose: w.cast.filter((m) => m.season_id === s.id && !m.cohort_id),
  }));
  return (
    <>
      <PageHeader help="cast" title="Cast" sub="Each person has their own six-week plan, counted from their episode date." actions={<AddCast seasons={w.seasons} cohorts={w.cohorts} templates={w.templates.filter((t) => t.kind === "speaker_cycle" && t.active !== false)} readOnly={w.readOnly} />} />
      <div className="space-y-9">
        {groups.map(({ season, cohorts, loose }) => (
          <section key={season.id}>
            <h2 className="display text-2xl font-semibold mb-3">{season.name}</h2>
            {cohorts.map(({ cohort, members }) => (
              <div key={cohort.id} className="mb-5">
                <p className="text-[11px] font-bold uppercase tracking-[.12em] text-muted mb-2">
                  {cohortLabel(season, cohort)}{cohort.start_date ? ` · starts ${fmtDate(cohort.start_date, { month: "short", day: "numeric", year: "numeric" })}` : ""}
                  {cohort.start_date && !cohort.start_date_confirmed && <span className="ml-2 normal-case tracking-normal font-semibold text-[#8a5a05]">not confirmed</span>}
                </p>
                {members.length === 0 ? <Empty title="No cast members yet">{cohort.start_date ? "Their reveal posts are already on the calendar." : "Add someone to begin."}</Empty> : <Grid members={members} w={w} today={today} />}
              </div>
            ))}
            {loose.length > 0 && <Grid members={loose} w={w} today={today} />}
          </section>
        ))}
      </div>
    </>
  );
}

function Grid({ members, w, today }: { members: Awaited<ReturnType<typeof loadWorkspace>>["cast"]; w: Awaited<ReturnType<typeof loadWorkspace>>; today: string }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {members.map((m) => {
        const ps = w.posts.filter((p) => p.cast_member_id === m.id && p.item_kind === "post");
        const done = ps.filter((p) => ["Live", "Done"].includes(p.status)).length;
        const waiting = ps.filter((p) => p.status === "Ready for approval").length;
        const days = m.episode_date ? diffDays(m.episode_date, today) : null;
        return (
          <li key={m.id}>
            <Link href={`/cast/${m.id}`} className="block rounded-[var(--radius)] border border-line bg-surface p-4 hover:border-accent/40 active:scale-[.995] transition">
              <div className="flex items-center gap-3.5">
                <span className="grid size-12 place-items-center rounded-full bg-accent-soft text-accent display text-xl font-semibold">{m.name[0]}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[17px] truncate">{m.name}</p>
                  <p className="text-sm text-muted">{m.episode_date ? fmtDate(m.episode_date, { month: "short", day: "numeric", year: "numeric" }) : "No date yet"}</p>
                </div>
                {days !== null && <div className="text-right"><p className="display text-2xl font-semibold leading-none">{Math.abs(days)}</p><p className="text-[11px] text-muted">{days >= 0 ? "days to go" : "days ago"}</p></div>}
              </div>
              <div className="mt-4 h-1.5 rounded-full bg-surface2 border border-line overflow-hidden"><div className="h-full bg-accent" style={{ width: `${ps.length ? (done / ps.length) * 100 : 0}%` }} /></div>
              <p className="mt-2 text-xs text-muted">{done} of {ps.length} posts live{waiting ? ` · ${waiting} need approval` : ""}</p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
