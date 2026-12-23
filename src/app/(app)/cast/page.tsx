import { anchorOf } from "@/lib/types";
import Link from "next/link";
import { loadWorkspace } from "@/lib/data";
import { diffDays } from "@/lib/scheduling";
import { cohortLabel, cycleKinds, fmtDate, kindOf, todayIso } from "@/lib/ui";
import { PostsList } from "@/components/PostsList";
import { AddCast } from "@/components/AddCast";
import { PageHeader } from "@/components/ui";
import { CastDirectory } from "@/components/CastDirectory";

export const metadata = { title: "Cast" };

export default async function CastPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const sp = await searchParams;
  const w = await loadWorkspace();
  const today = todayIso();
  const cohortName = (m: (typeof w.cast)[number]) => {
    const season = w.seasons.find((x) => x.id === m.season_id);
    const cohort = w.cohorts.find((x) => x.id === m.cohort_id);
    return cohort ? cohortLabel(season, cohort) : season?.name ?? "No season";
  };
  const plansOf = (m: (typeof w.cast)[number]) => {
    const own = w.cycles.find((cy) => cy.kind === "cast" && cy.cast_member_id === m.id);
    const reveal = m.cohort_id ? w.cycles.find((cy) => cy.kind === "cohort" && cy.cohort_id === m.cohort_id) : undefined;
    return [
      ...(own ? [w.templates.find((t) => t.id === own.template_id)?.name ?? "Spotlight plan"] : []),
      ...(reveal ? ["Cohort reveal"] : []),
      ...w.cycles.filter((cy) => cy.kind === "extra" && cy.cast_member_id === m.id).map((cy) => w.templates.find((t) => t.id === cy.template_id)?.name ?? "Extra plan"),
    ];
  };
  const person = (m: (typeof w.cast)[number]) => {
    const ps = w.posts.filter((p) => p.cast_member_id === m.id && p.item_kind === "post");
    return { id: m.id, name: m.name, business: m.business ?? null, dateLabel: m.episode_date ? fmtDate(m.episode_date, { month: "short", day: "numeric", year: "numeric" }) : "No date yet",
      days: m.episode_date ? diffDays(m.episode_date, today) : null, total: ps.length, done: ps.filter((p) => ["Live", "Done"].includes(p.status)).length, waiting: ps.filter((p) => p.status === "Ready for approval").length,
      plans: plansOf(m), where: cohortName(m), sortKey: m.episode_date ?? "9999-12-31" };
  };
  // One list in episode order, so nobody sits alone in a group. Season and cohort show on each card, and the filter narrows by them.
  const people = [{ key: "all", members: w.cast.map(person).sort((a, b) => a.sortKey.localeCompare(b.sortKey) || a.name.localeCompare(b.name)) }];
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
        <PageHeader help="cast" title="Cast posts" sub="Every speaker and cohort post. Pick a person to see only theirs." />
        <PostsList rows={rows} cast={w.cast.map((c) => ({ id: c.id, name: c.name }))} today={today} readOnly={w.readOnly} initial={{ view: sp.view }} peopleHref="/cast" />
      </>
    );
  }
  return (
    <>
      <PageHeader help="cast" title="Cast" sub="Each person has their own six-week plan, counted from their episode date." actions={<AddCast seasons={w.seasons} cohorts={w.cohorts} templates={w.templates.filter((t) => t.kind === "speaker_cycle" && t.active !== false && !anchorOf(t))} readOnly={w.readOnly} />} />
      <p className="mb-4 text-sm"><Link href="/cast?view=list" className="font-semibold text-accent">Cast posts: see every speaker post as a list, grid or calendar →</Link></p>
      <CastDirectory readOnly={w.readOnly} groups={people} />
    </>
  );
}

