import Link from "next/link";
import { loadWorkspace } from "@/lib/data";
import { diffDays } from "@/lib/scheduling";
import { cohortLabel, cycleKinds, fmtDate, kindOf, todayIso } from "@/lib/ui";
import clsx from "clsx";
import { PostsList } from "@/components/PostsList";
import { AddCast } from "@/components/AddCast";
import { PageHeader } from "@/components/ui";
import { CastDirectory } from "@/components/CastDirectory";

export const metadata = { title: "Cast" };

export default async function CastPage({ searchParams }: { searchParams: Promise<{ tab?: string; view?: string }> }) {
  const sp = await searchParams;
  const w = await loadWorkspace();
  const today = todayIso();
  const groups = w.seasons.map((s) => ({
    season: s,
    cohorts: w.cohorts.filter((c) => c.season_id === s.id).map((c) => ({ cohort: c, members: w.cast.filter((m) => m.cohort_id === c.id) })),
    loose: w.cast.filter((m) => m.season_id === s.id && !m.cohort_id),
  }));
  const person = (m: (typeof w.cast)[number]) => {
    const ps = w.posts.filter((p) => p.cast_member_id === m.id && p.item_kind === "post");
    return { id: m.id, name: m.name, business: m.business ?? null, dateLabel: m.episode_date ? fmtDate(m.episode_date, { month: "short", day: "numeric", year: "numeric" }) : "No date yet",
      days: m.episode_date ? diffDays(m.episode_date, today) : null, total: ps.length, done: ps.filter((p) => ["Live", "Done"].includes(p.status)).length, waiting: ps.filter((p) => p.status === "Ready for approval").length };
  };
  const people = groups.flatMap(({ season, cohorts, loose }) => [
    ...cohorts.map(({ cohort, members }, i) => ({
      key: cohort.id, title: i === 0 ? season.name : undefined,
      label: `${cohortLabel(season, cohort)}${cohort.start_date ? ` · starts ${fmtDate(cohort.start_date, { month: "short", day: "numeric", year: "numeric" })}` : ""}`,
      note: cohort.start_date && !cohort.start_date_confirmed ? "not confirmed" : undefined,
      empty: cohort.start_date ? "Their reveal posts are already on the calendar." : "Add someone to begin.", members: members.map(person),
    })),
    ...(loose.length ? [{ key: `${season.id}-loose`, title: cohorts.length ? undefined : season.name, members: loose.map(person) }] : []),
  ]);
  const internal = sp.tab === "internal";
  const tabs = (
    <nav className="mb-5 inline-flex rounded-xl border border-line bg-surface p-0.5" aria-label="Cast sections">
      {([["", "Cast members"], ["internal", "Internal"]] as const).map(([t, l]) => (
        <Link key={t} href={t ? `/cast?tab=${t}` : "/cast"} aria-current={internal === !!t ? "page" : undefined}
          className={clsx("h-9 px-4 rounded-[10px] text-[13px] font-semibold inline-flex items-center", internal === !!t ? "bg-ink text-white" : "text-muted")}>{l}</Link>
      ))}
    </nav>
  );
  if (internal) {
    const kinds = cycleKinds(w);
    const rows = w.posts.filter((p) => !p.cast_member_id && !p.cohort_id && p.item_kind === "post").map((p) => ({
      id: p.id, title: p.title, date: p.scheduled_date, time: p.scheduled_time, kind: kindOf(p, kinds), status: p.status, castId: null, castName: null,
      platforms: w.platforms.filter((x) => x.post_id === p.id).map((x) => x.platform), placement: p.placement, mix: p.mix, owner: p.owner_text, phase: p.phase,
    }));
    return (
      <>
        <PageHeader help="cast" title="Cast" sub="Speaker Island's own accounts: the weekly brand rhythm, separate from any one speaker. Change the rhythm under Templates." />
        {tabs}
        <PostsList rows={rows} cast={w.cast.map((c) => ({ id: c.id, name: c.name }))} today={today} readOnly={w.readOnly} initial={{}} internal />
      </>
    );
  }
  if (sp.view === "list" || sp.view === "grid" || sp.view === "calendar") {
    const kinds = cycleKinds(w);
    const names = new Map(w.cast.map((c) => [c.id, c.name]));
    const rows = w.posts.filter((p) => (p.cast_member_id || p.cohort_id) && p.item_kind === "post").map((p) => ({
      id: p.id, title: p.title, date: p.scheduled_date, time: p.scheduled_time, kind: kindOf(p, kinds), status: p.status, castId: p.cast_member_id,
      castName: p.cast_member_id ? names.get(p.cast_member_id) ?? null : null, platforms: w.platforms.filter((x) => x.post_id === p.id).map((x) => x.platform),
      placement: p.placement, mix: p.mix, owner: p.owner_text, phase: p.phase, thumb: w.media.filter((m) => m.post_id === p.id && m.storage_path)[0] ?? null,
    }));
    return (
      <>
        <PageHeader help="cast" title="Cast" sub="Every speaker and cohort post. Pick a person to see only theirs." />
        {tabs}
        <PostsList rows={rows} cast={w.cast.map((c) => ({ id: c.id, name: c.name }))} today={today} readOnly={w.readOnly} initial={{ view: sp.view }} peopleHref="/cast" />
      </>
    );
  }
  return (
    <>
      <PageHeader help="cast" title="Cast" sub="Each person has their own six-week plan, counted from their episode date." actions={<AddCast seasons={w.seasons} cohorts={w.cohorts} templates={w.templates.filter((t) => t.kind === "speaker_cycle" && t.active !== false)} readOnly={w.readOnly} />} />
      {tabs}
      <p className="mb-4 text-sm"><Link href="/cast?view=list" className="font-semibold text-accent">See all speaker posts as a list, grid or calendar →</Link></p>
      <CastDirectory readOnly={w.readOnly} groups={people} />
    </>
  );
}

