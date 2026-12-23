import { anchorOf } from "@/lib/types";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Circle, CircleCheck, ListChecks, ChevronRight } from "lucide-react";
import { loadWorkspace } from "@/lib/data";
import { diffDays } from "@/lib/scheduling";
import { cohortLabel, cycleKinds, fmtDate, fmtTime, kindOf, todayIso } from "@/lib/ui";
import { OpenPost } from "@/components/OpenPost";
import { EpisodeDate } from "@/components/EpisodeDate";
import { EditCast } from "@/components/EditCast";
import { CastPlans } from "@/components/CastPlans";
import { NewPostButton } from "@/components/CreatePost";
import { PROFILE_FIELDS, accountLabel, splitAccounts } from "@/lib/socialUrls";
import { Card, KindDot, Platforms, StatusBadge } from "@/components/ui";

const ORDER = ["Prep", "Approve", "Pre-episode / Press", "Episode", "Post-episode", "Upsell", "Review"];

export default async function CastMember({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const w = await loadWorkspace();
  const m = w.cast.find((c) => c.id === id);
  if (!m) notFound();
  const today = todayIso();
  const kinds = cycleKinds(w);
  const season = w.seasons.find((s) => s.id === m.season_id);
  const cohort = w.cohorts.find((c) => c.id === m.cohort_id);
  const mine = w.posts.filter((p) => p.cast_member_id === m.id).sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
  const phases = [...new Set([...ORDER, ...mine.map((p) => p.phase ?? "Other")])].filter((ph) => mine.some((p) => (p.phase ?? "Other") === ph));
  const days = m.episode_date ? diffDays(m.episode_date, today) : null;
  const castCycle = w.cycles.find((cy) => cy.kind === "cast" && cy.cast_member_id === m.id);
  const cohortCycle = m.cohort_id ? w.cycles.find((cy) => cy.kind === "cohort" && cy.cohort_id === m.cohort_id) : undefined;
  const isDone = (s: string) => ["Done", "Live"].includes(s);
  const posts = mine.filter((p) => p.item_kind === "post");
  const planTemplates = w.templates.filter((t) => t.kind === "speaker_cycle" && t.active !== false && !anchorOf(t)).map((t) => ({ id: t.id, name: t.name }));
  const extraTemplates = w.templates.filter((t) => t.kind === "speaker_cycle" && t.active !== false && anchorOf(t)).map((t) => ({ id: t.id, name: t.name, anchor: anchorOf(t)! }));
  const extras = w.cycles.filter((cy) => cy.kind === "extra" && cy.cast_member_id === m.id).map((cy) => ({
    id: cy.id, name: w.templates.find((t) => t.id === cy.template_id)?.name ?? "Extra plan", count: w.posts.filter((p) => p.cycle_id === cy.id).length,
    date: cy.anchor_date, airDate: cy.air_date ?? null, anchor: anchorOf(w.templates.find((t) => t.id === cy.template_id) ?? {}) ?? "package_send" as const,
  }));
  const activePlans = [
    ...(castCycle ? [{ name: w.templates.find((t) => t.id === castCycle.template_id)?.name ?? "Spotlight plan", count: mine.length, spotlight: true }] : []),
    ...(cohortCycle ? [{ name: `${w.templates.find((t) => t.id === cohortCycle.template_id)?.name ?? "Cohort reveal"} (cohort)`, count: w.posts.filter((p) => p.cycle_id === cohortCycle.id && p.title.includes(m.name)).length }] : []),
  ];

  return (
    <div className="space-y-6">
      <Link href="/cast" className="inline-flex items-center gap-1 text-sm font-semibold text-muted"><ChevronLeft size={16} /> Cast</Link>
      <Card className="brand-grad text-white border-0 p-5 md:p-7">
        <p className="text-[11px] font-bold uppercase tracking-[.14em] text-white/70">{cohort ? cohortLabel(season, cohort) : season?.name ?? "Cast member"}{m.business ? ` · ${m.business}` : ""}</p>
        <h1 className="display text-[34px] md:text-[44px] font-semibold leading-tight">{m.name}</h1>
        <div className="mt-3 flex flex-wrap items-end gap-x-8 gap-y-2">
          <div>
            <p className="text-white/70 text-xs font-semibold uppercase tracking-wider">Episode</p>
            <p className="display text-2xl font-semibold">{m.episode_date ? fmtDate(m.episode_date, { weekday: "long", month: "long", day: "numeric" }) : "No date yet"}</p>
            {!m.episode_date_confirmed && m.episode_date && <p className="text-xs text-white/75 mt-0.5">Date not confirmed yet</p>}
          </div>
          {days !== null && <div><p className="text-white/70 text-xs font-semibold uppercase tracking-wider">{days >= 0 ? "Countdown" : "Released"}</p><p className="display text-2xl font-semibold">{Math.abs(days)} days {days >= 0 ? "to go" : "ago"}</p></div>}
          <div><p className="text-white/70 text-xs font-semibold uppercase tracking-wider">Posts live</p><p className="display text-2xl font-semibold">{posts.filter((p) => isDone(p.status)).length} / {posts.length}</p></div>
        </div>
        <div className="flex flex-wrap items-center gap-x-3">
          <EpisodeDate castId={m.id} date={m.episode_date} readOnly={w.readOnly} />
          <div className="mt-3"><EditCast member={m} seasons={w.seasons} cohorts={w.cohorts} postCount={mine.length} plans={{ active: activePlans, templates: planTemplates }} readOnly={w.readOnly} /></div>
        </div>
        {PROFILE_FIELDS.some((p) => m.handles?.[p.key]) && (
          <div className="mt-4 grid gap-y-1.5 text-sm text-white/90 sm:w-fit sm:grid-cols-[max-content_max-content] sm:gap-x-12">
            {PROFILE_FIELDS.filter((p) => m.handles?.[p.key]).map((p) => (
              <p key={p.key} className="flex flex-wrap items-baseline gap-x-2">
                <span className="w-20 shrink-0 text-xs font-semibold uppercase tracking-wider text-white/70">{p.label}</span>
                {splitAccounts(m.handles[p.key]).map((u) => <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="font-semibold underline decoration-white/40 underline-offset-2 hover:decoration-white">{accountLabel(u)}</a>)}
              </p>
            ))}
          </div>
        )}
      </Card>

      <CastPlans castId={m.id} episodeDate={m.episode_date} readOnly={w.readOnly} templates={planTemplates} active={activePlans} extras={extras} extraTemplates={extraTemplates} />

      <div className="flex items-center justify-between">
        <div><h2 className="display text-2xl font-semibold">The plan</h2><p className="text-sm text-muted">Tasks are steps for the team. Posts go out on the platforms.</p></div>
        <div className="flex gap-2">
          <Link href={`/posts?cast=${m.id}`} className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-semibold"><ListChecks size={16} /> All posts</Link>
          <NewPostButton cast={w.cast.map((c) => ({ id: c.id, name: c.name }))} castId={m.id} readOnly={w.readOnly} />
        </div>
      </div>

      <ol className="space-y-5">
        {phases.map((ph) => {
          const items = mine.filter((p) => (p.phase ?? "Other") === ph);
          return (
            <li key={ph}>
              <div className="mb-2.5 flex items-baseline gap-3">
                <h3 className="display text-xl font-semibold">{ph}</h3>
                <span className="text-sm text-muted">{items.filter((p) => isDone(p.status)).length} of {items.length} done · {items.filter((p) => p.item_kind === "task").length} {items.filter((p) => p.item_kind === "task").length === 1 ? "task" : "tasks"}, {items.filter((p) => p.item_kind !== "task").length} {items.filter((p) => p.item_kind !== "task").length === 1 ? "post" : "posts"}</span>
              </div>
              <Card className="divide-y divide-line">
                {items.map((p) => {
                  const task = p.item_kind === "task";
                  const past = p.scheduled_date < today && !isDone(p.status);
                  return (
                    <OpenPost key={p.id} id={p.id} className="row-link group w-full text-left flex items-start gap-3.5 p-4 md:px-6 md:py-[18px]">
                      <span className="mt-0.5 text-accent shrink-0">{isDone(p.status) ? <CircleCheck size={20} /> : <Circle size={20} className="text-line" />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          {task && <span className="rounded-md bg-sun-soft px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#6b4700]">Task</span>}
                          <span className={task ? "text-[16px] font-medium leading-snug" : "text-[16px] font-semibold leading-snug"}>{task ? p.title : p.title.split("·").pop()?.replace(/\s*\(.*$/, "").trim()}</span>
                        </span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                          <span className={past ? "text-hot font-semibold" : ""}>{fmtDate(p.scheduled_date)}{!task && ` · ${fmtTime(p.scheduled_time)}`}</span>
                          {task ? <span>{p.owner_text ? `Owner: ${p.owner_text}` : "No owner yet"}</span> : <><KindDot kind={kindOf(p, kinds)} size={7} /><Platforms list={w.platforms.filter((x) => x.post_id === p.id).map((x) => x.platform)} /></>}
                        </span>
                      </span>
                      {!task && <StatusBadge status={p.status} className="self-start" />}
                      <ChevronRight size={18} className="shrink-0 self-center text-black/20 transition group-hover:translate-x-0.5 group-hover:text-accent" aria-hidden />
                    </OpenPost>
                  );
                })}
              </Card>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
