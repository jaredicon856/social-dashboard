import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { loadWorkspace } from "@/lib/data";
import { diffDays } from "@/lib/scheduling";
import { cohortLabel, fmtDate, todayIso } from "@/lib/ui";
import { AddCohort, AddSeason } from "@/components/SeasonTools";
import { ManageItem } from "@/components/ManageItem";
import { Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "Seasons" };

export default async function SeasonsPage() {
  const w = await loadWorkspace();
  const today = todayIso();
  return (
    <>
      <PageHeader help="seasons" title="Seasons" sub="Each cohort has a start date, its cast, and a reveal schedule counted back from that date." actions={<AddSeason readOnly={w.readOnly} />} />
      <div className="space-y-9">
        {w.seasons.map((s) => {
          const cohorts = w.cohorts.filter((c) => c.season_id === s.id);
          return (
            <section key={s.id}>
              <div className="flex items-center justify-between mb-3">
                <h2 className="display text-2xl font-semibold">{s.name}</h2>
                <span className="flex gap-2"><ManageItem target="season" id={s.id} name={s.name} readOnly={w.readOnly} backTo="/seasons" /><AddCohort seasonId={s.id} seasonName={s.name} readOnly={w.readOnly} /></span>
              </div>
              {cohorts.length === 0 ? <Empty title="No cohorts yet">Add one to start planning its reveals.</Empty> : (
                <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {cohorts.map((c) => {
                    const members = w.cast.filter((m) => m.cohort_id === c.id).length;
                    const reveals = w.posts.filter((p) => p.cohort_id === c.id && p.item_kind === "post").length;
                    const days = c.start_date ? diffDays(c.start_date, today) : null;
                    return (
                      <li key={c.id}>
                        <Link href={`/seasons/${c.id}`} className="group block rounded-[var(--radius)] border border-line bg-surface p-5 hover:border-accent/40 active:scale-[.995] transition">
                          <div className="flex items-start gap-4">
                            <div className="flex-1 min-w-0">
                              <h3 className="font-semibold text-lg">{cohortLabel(s, c)}</h3>
                              <p className="text-sm text-muted mt-0.5">{c.start_date ? `Starts ${fmtDate(c.start_date, { weekday: "short", month: "long", day: "numeric", year: "numeric" })}` : "No start date yet"}</p>
                              {c.start_date && !c.start_date_confirmed && <span className="mt-2 inline-block rounded-full bg-sun-soft px-2.5 py-0.5 text-[11px] font-semibold text-[#7a5200]">Date not confirmed</span>}
                            </div>
                            {days !== null && <div className="text-right"><p className="display text-3xl font-semibold leading-none">{Math.abs(days)}</p><p className="text-[11px] text-muted mt-1">{days >= 0 ? "days to go" : "days in"}</p></div>}
                          </div>
                          <p className="mt-4 flex items-center text-sm text-muted">{members} cast · {reveals} reveal {reveals === 1 ? "post" : "posts"}<ChevronRight size={16} className="ml-auto text-accent group-hover:translate-x-0.5 transition" /></p>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
