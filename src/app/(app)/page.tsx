import Link from "next/link";
import { AlertCircle, ArrowRight, Clock } from "lucide-react";
import { loadWorkspace } from "@/lib/data";
import { diffDays, feedMix, problems, addDays } from "@/lib/scheduling";
import { cycleKinds, fmtDate, fmtTime, kindOf, todayIso, weekRange } from "@/lib/ui";
import { StartHere, type GuideStep } from "@/components/StartHere";
import { OpenPost } from "@/components/OpenPost";
import { WeekApprove } from "@/components/WeekApprove";
import { Card, Empty, KindDot, Platforms, SectionTitle, StatusBadge } from "@/components/ui";

export const metadata = { title: "Home" };

const greeting = () => {
  const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "America/Chicago" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

export default async function Home() {
  const w = await loadWorkspace();
  const today = todayIso();
  const kinds = cycleKinds(w);
  const week = weekRange(today);
  const real = w.posts.filter((p) => p.item_kind === "post");
  const todays = w.posts.filter((p) => p.scheduled_date === today).sort((a, b) => (a.scheduled_time ?? "").localeCompare(b.scheduled_time ?? ""));
  const waiting = real.filter((p) => p.status === "Ready for approval");
  const waitingWeek = waiting.filter((p) => p.scheduled_date >= week.from && p.scheduled_date <= week.to);

  const probs = problems(
    real.map((p) => ({ id: p.id, itemKind: p.item_kind, date: p.scheduled_date, time: p.scheduled_time, timezone: p.timezone, status: p.status, placement: p.placement, hasMedia: w.media.some((m) => m.post_id === p.id), hasCaption: w.platforms.filter((x) => x.post_id === p.id).every((x) => !!x.caption) })),
    new Date(), { from: today, to: addDays(today, 6) },
  );
  const pdue = probs.filter((p) => p.type === "due_not_approved");
  const pother = probs.filter((p) => p.type !== "due_not_approved");

  const month = today.slice(0, 7);
  const mix = feedMix(real.map((p) => ({ itemKind: p.item_kind, date: p.scheduled_date, placement: p.placement, mix: p.mix })), month, w.settings.feed_mix_goals, { includeStories: w.settings.include_stories_in_mix });

  const upcoming = w.cast.filter((c) => c.episode_date && c.episode_date >= today).sort((a, b) => a.episode_date!.localeCompare(b.episode_date!))[0];
  const upPosts = upcoming ? w.posts.filter((p) => p.cast_member_id === upcoming.id && p.item_kind === "post") : [];
  const upDone = upPosts.filter((p) => ["Live", "Done"].includes(p.status)).length;
  const days = upcoming ? diffDays(upcoming.episode_date!, today) : 0;
  const nextUp = upcoming ? upPosts.find((p) => p.scheduled_date >= today) : undefined;

  const doneStatus = ["Approved", "Scheduled", "Live", "Done"];
  const guide: GuideStep[] = [
    { id: "cast", title: "Add a cast member", body: "Enter their name and episode date. The app builds their whole plan.", href: "/cast", cta: "Go to Cast", done: w.cast.length > 1 || w.cast.some((c) => c.episode_date_confirmed) },
    { id: "caption", title: "Write a caption", body: "Open any post, write the caption and attach the media.", href: "/posts", cta: "Open Posts", done: w.platforms.some((p) => !!p.caption) },
    { id: "ready", title: "Mark a post ready", body: "Set its status to Ready for approval so the team can review it.", href: "/posts", cta: "Open Posts", done: real.some((p) => p.status !== "Idea" && p.status !== "In progress") },
    { id: "approve", title: "Approve a post", body: "Approve one post, or the whole week from the Needs approval card.", href: "/posts", cta: "See what is waiting", done: real.some((p) => doneStatus.includes(p.status)) },
    { id: "live", title: "Publish it, then mark it Live", body: "Post on the platform yourself at the scheduled time, then mark it Live here.", href: "/calendar", cta: "Open Calendar", done: real.some((p) => ["Live", "Done"].includes(p.status)) },
  ];

  const dayStrip = Array.from({ length: 7 }, (_, i) => addDays(week.from, i));

  return (
    <div className="space-y-7">
      <header>
        <p className="text-sm font-semibold text-muted">{fmtDate(today, { weekday: "long", month: "long", day: "numeric" })}</p>
        <h1 className="display text-[32px] md:text-[40px] leading-tight font-semibold">{greeting()}.</h1>
      </header>

      <StartHere steps={guide} />

      {upcoming ? (
        <Card className="overflow-hidden brand-grad text-white border-0">
          <div className="p-5 md:p-7 grid gap-5 md:grid-cols-[1fr_auto] items-end">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[.14em] text-white/70">Next episode on the calendar</p>
              <h2 className="display text-[30px] md:text-[38px] font-semibold leading-tight mt-1">{upcoming.name}</h2>
              <p className="mt-1 text-white/80 text-[15px]">
                {fmtDate(upcoming.episode_date!, { weekday: "long", month: "long", day: "numeric" })}
                {!upcoming.episode_date_confirmed && <span className="ml-2 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold">Date not confirmed yet</span>}
              </p>
              <p className="mt-3 max-w-xl text-[13px] text-white/70">Every post for this spotlight is scheduled from the episode date. Move the date and the plan moves with it.</p>
              <div className="mt-4 h-2 rounded-full bg-white/20 overflow-hidden" aria-label={`${upDone} of ${upPosts.length} posts live`}>
                <div className="h-full rounded-full bg-sun" style={{ width: `${upPosts.length ? (upDone / upPosts.length) * 100 : 0}%` }} />
              </div>
              <p className="mt-2 text-sm text-white/80">{upDone} of {upPosts.length} posts live{nextUp ? ` · next: ${nextUp.title.split("·").pop()?.replace(/\s*\(.*$/, "").trim()}, ${fmtDate(nextUp.scheduled_date)}` : ""}</p>
            </div>
            <div className="flex items-end gap-4 md:flex-col md:items-end">
              <div className="text-right"><p className="display text-[56px] md:text-[72px] leading-none font-semibold">{days}</p><p className="text-sm text-white/80">{days === 1 ? "day to go" : "days to go"}</p></div>
              <Link href={`/cast/${upcoming.id}`} className="inline-flex h-11 items-center gap-2 rounded-xl bg-white text-accent px-4 text-sm font-semibold">Open <ArrowRight size={16} /></Link>
            </div>
          </div>
        </Card>
      ) : (
        <Empty title="No upcoming episodes">Add a cast member to build their six-week plan.</Empty>
      )}

      <div className="grid gap-7 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-7">
          <section>
            <SectionTitle aside={<Link href="/calendar" className="text-sm font-semibold text-accent">Calendar</Link>} hint="Posts and tasks due today. Tap a day to open the calendar.">Today</SectionTitle>
            <div className="mb-3 flex gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1" aria-label="This week">
              {dayStrip.map((d) => {
                const n = w.posts.filter((p) => p.scheduled_date === d && p.item_kind === "post").length;
                return (
                  <Link key={d} href="/calendar" className={`flex-1 min-w-[46px] rounded-2xl border px-2 py-2 text-center ${d === today ? "bg-ink text-white border-ink" : "bg-surface border-line"}`}>
                    <span className={`block text-[10px] font-bold uppercase tracking-wider ${d === today ? "text-white/70" : "text-muted"}`}>{fmtDate(d, { weekday: "short" })}</span>
                    <span className="block text-lg font-semibold leading-tight">{Number(d.slice(8))}</span>
                    <span className={`block text-[10px] ${d === today ? "text-white/70" : "text-muted"}`}>{n ? `${n} post${n > 1 ? "s" : ""}` : "none"}</span>
                  </Link>
                );
              })}
            </div>
            {todays.length === 0 ? (
              <Empty title="Nothing scheduled today">Enjoy the quiet, or open the calendar to plan ahead.</Empty>
            ) : (
              <ul className="space-y-2">
                {todays.map((p) => (
                  <li key={p.id}>
                    <OpenPost id={p.id} className="w-full text-left rounded-2xl bg-surface border border-line p-4 flex gap-3 hover:border-accent/40 active:scale-[.995] transition">
                      <span className="mt-1.5"><KindDot kind={kindOf(p, kinds)} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold leading-snug">{p.title}</span>
                        <span className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                          <Clock size={12} /> {fmtTime(p.scheduled_time)}
                          <Platforms list={w.platforms.filter((x) => x.post_id === p.id).map((x) => x.platform)} />
                        </span>
                      </span>
                      <StatusBadge status={p.status} className="self-start" />
                    </OpenPost>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <SectionTitle aside={<span className="text-sm text-muted">{waiting.length} waiting</span>} hint="Posts marked ready by the team. Review them, then approve.">Needs approval</SectionTitle>
            {waiting.length === 0 ? (
              <Empty title="Nothing waiting">Posts show up here once someone submits them.</Empty>
            ) : (
              <Card className="p-4">
                <ul className="divide-y divide-line">
                  {waiting.slice(0, 5).map((p) => (
                    <li key={p.id}>
                      <OpenPost id={p.id} className="w-full text-left py-3 flex items-center gap-3">
                        <KindDot kind={kindOf(p, kinds)} />
                        <span className="flex-1 min-w-0 truncate font-medium">{p.title}</span>
                        <span className="text-xs text-muted shrink-0">{fmtDate(p.scheduled_date, { month: "short", day: "numeric" })}</span>
                      </OpenPost>
                    </li>
                  ))}
                </ul>
                <div className="pt-3 border-t border-line">
                  <WeekApprove from={week.from} to={week.to} count={waitingWeek.length} disabled={w.readOnly} />
                  {waitingWeek.length === 0 && <p className="mt-2 text-xs text-muted">Nothing from this week is waiting.</p>}
                </div>
              </Card>
            )}
          </section>
        </div>

        <div className="space-y-7">
          <section>
            <SectionTitle aside={pdue.length + pother.length > 0 ? <span className="text-sm font-semibold text-hot">{pdue.length + pother.length}</span> : null} hint="Late approvals, missing posts and empty days in the next 7 days.">Needs attention</SectionTitle>
            {pdue.length + pother.length === 0 ? (
              <Empty title="All clear">No late approvals, missing media or empty days this week.</Empty>
            ) : (
              <Card className="divide-y divide-line">
                {pdue.slice(0, 4).map((p) => (
                  <OpenPost key={p.postId} id={p.postId!} className="w-full text-left flex gap-3 p-4">
                    <AlertCircle size={18} className="text-hot shrink-0 mt-0.5" />
                    <span className="text-sm"><b className="font-semibold">{real.find((x) => x.id === p.postId)?.title.split("·").pop()?.replace(/\s*\(.*$/, "").trim()}</b><br /><span className="text-muted">Due {fmtDate(p.date)}, not approved</span></span>
                  </OpenPost>
                ))}
                {pdue.length > 4 && <Link href="/posts?status=late" className="block p-4 text-sm font-semibold text-accent">+{pdue.length - 4} more late posts</Link>}
                {pother.map((p, i) => (
                  <div key={i} className="flex gap-3 p-4 text-sm">
                    <AlertCircle size={18} className="text-sun shrink-0 mt-0.5" />
                    <span>{p.type === "no_feed_post" ? `No feed post on ${fmtDate(p.date, { weekday: "long", month: "short", day: "numeric" })}` : p.message}</span>
                  </div>
                ))}
              </Card>
            )}
          </section>

          <section>
            <SectionTitle aside={<span className="text-sm text-muted">{fmtDate(`${month}-01`, { month: "long" })}</span>} hint="How this month's feed posts split by type, compared with your goals.">Feed mix</SectionTitle>
            <Card className="p-5 space-y-4">
              {mix.total === 0 ? <p className="text-sm text-muted">No feed posts this month.</p> : mix.rows.map((r) => (
                <div key={r.mix}>
                  <div className="flex justify-between text-sm"><span className="font-semibold">{r.mix}</span><span className="text-muted">{r.pct === null ? "n/a" : `${Math.round(r.pct)}%`} <span className="text-[#b0aa9b]">of {r.goal}%</span></span></div>
                  <div className="relative mt-1.5 h-2.5 rounded-full bg-surface2 border border-line">
                    <div className="h-full rounded-full" style={{ width: `${Math.min(100, r.pct ?? 0)}%`, background: Math.abs(r.delta ?? 0) <= 5 ? "var(--accent)" : "var(--sun)" }} />
                    <span className="absolute -top-1 h-4.5 w-0.5 bg-ink" style={{ left: `${r.goal}%`, height: 18 }} aria-hidden />
                  </div>
                </div>
              ))}
              <p className="text-xs text-muted">{w.settings.include_stories_in_mix ? "Counting feed posts and Stories." : "Counting feed posts only."} Black line is the goal.</p>
            </Card>
          </section>

          <Card className="p-5 bg-surface2 border-dashed">
            <p className="font-semibold">Account numbers</p>
            <p className="text-sm text-muted mt-1">Followers, reach and views appear here once metrics are connected.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
