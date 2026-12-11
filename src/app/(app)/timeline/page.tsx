import Link from "next/link";
import { loadWorkspace } from "@/lib/data";
import { addDays, diffDays, mondayOf } from "@/lib/scheduling";
import { KIND_META, cycleKinds, fmtDate, kindOf, todayIso, type Kind } from "@/lib/ui";
import { Card, PageHeader } from "@/components/ui";

export const metadata = { title: "Timeline" };

const DAY = 16; // px per day
const WEEKS = 12;

export default async function TimelinePage() {
  const w = await loadWorkspace();
  const today = todayIso();
  const start = addDays(mondayOf(today), -7);
  const total = WEEKS * 7;
  const end = addDays(start, total - 1);
  const x = (d: string) => diffDays(d, start) * DAY;
  const kinds = cycleKinds(w);
  const weeks = Array.from({ length: WEEKS }, (_, i) => addDays(start, i * 7));

  const groups = [
    { label: "Prep and approval", phases: ["Prep", "Approve"] },
    { label: "Press week", phases: ["Pre-episode / Press"] },
    { label: "Episode drop", phases: ["Episode"] },
    { label: "After the episode", phases: ["Post-episode", "Upsell", "Review"] },
  ];

  type Row = { key: string; label: string; sub?: string; bars?: { from: string; to: string; color: string; href: string; n: number }[]; dots?: { date: string; color: string }[] };
  const rows: Row[] = [];
  for (const m of w.cast) {
    const mine = w.posts.filter((p) => p.cast_member_id === m.id);
    rows.push({
      key: m.id, label: m.name, sub: "Spotlight",
      bars: groups.flatMap((g, i) => {
        const ps = mine.filter((p) => g.phases.includes(p.phase ?? ""));
        if (!ps.length) return [];
        const dates = ps.map((p) => p.scheduled_date).sort();
        return [{ from: dates[0], to: dates.at(-1)!, color: ["#9bb9b6", "var(--t-speaker)", "var(--t-reveal)", "#7aa7a3"][i], href: `/posts?cast=${m.id}`, n: ps.length }];
      }),
    });
  }
  for (const c of w.cohorts.filter((c) => w.posts.some((p) => p.cohort_id === c.id))) {
    const ps = w.posts.filter((p) => p.cohort_id === c.id);
    const dates = ps.map((p) => p.scheduled_date).sort();
    rows.push({ key: c.id, label: `${c.name} reveals`, sub: "Cast reveals", bars: [{ from: dates[0], to: dates.at(-1)!, color: "var(--t-reveal)", href: "/calendar", n: ps.length }] });
  }
  (["organic", "story", "reshare"] as Kind[]).forEach((k) => {
    const ps = w.posts.filter((p) => kindOf(p, kinds) === k && p.scheduled_date >= start && p.scheduled_date <= end);
    if (ps.length) rows.push({ key: k, label: KIND_META[k].label, sub: "Weekly rhythm", dots: ps.map((p) => ({ date: p.scheduled_date, color: KIND_META[k].color })) });
  });

  return (
    <>
      <PageHeader title="Timeline" sub="Where each plan sits across the next twelve weeks, so nothing piles up on one day." />
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <div style={{ width: 132 + total * DAY }} className="relative">
            <div className="flex sticky top-0 bg-surface border-b border-line z-10">
              <div className="w-[132px] shrink-0 sticky left-0 bg-surface z-20" />
              <div className="relative flex" style={{ width: total * DAY }}>
                {weeks.map((wk) => (
                  <div key={wk} className={`border-l border-line px-2 py-2.5 text-[11px] font-bold uppercase tracking-wider ${wk === mondayOf(today) ? "text-accent bg-sun-soft" : "text-muted"}`} style={{ width: 7 * DAY }}>
                    {fmtDate(wk, { month: "short", day: "numeric" })}
                  </div>
                ))}
              </div>
            </div>
            {rows.map((r) => (
              <div key={r.key} className="flex border-b border-line last:border-0 min-h-[64px]">
                <div className="w-[132px] shrink-0 sticky left-0 bg-surface z-10 px-3 py-3 border-r border-line">
                  <p className="font-semibold text-sm leading-tight">{r.label}</p>
                  <p className="text-[11px] text-muted mt-0.5">{r.sub}</p>
                </div>
                <div className="relative" style={{ width: total * DAY }}>
                  {weeks.map((wk, i) => <span key={wk} className="absolute inset-y-0 border-l border-line/70" style={{ left: i * 7 * DAY }} />)}
                  <span className="absolute inset-y-0 w-0.5 bg-hot z-[5]" style={{ left: x(today) + DAY / 2 }} aria-label="Today" />
                  {r.bars?.map((b, i) => {
                    const l = Math.max(0, x(b.from)); const rr = Math.min(total * DAY, x(b.to) + DAY);
                    if (rr <= 0 || l >= total * DAY) return null;
                    return (
                      <Link key={i} href={b.href} className="absolute top-[18px] h-7 rounded-lg px-2 text-[11px] font-semibold text-white flex items-center overflow-hidden whitespace-nowrap hover:brightness-110"
                        style={{ left: l, width: Math.max(rr - l, 28), background: b.color }} title={`${fmtDate(b.from)} to ${fmtDate(b.to)}`}>
                        {b.n} {b.n === 1 ? "post" : "posts"}
                      </Link>
                    );
                  })}
                  {r.dots?.map((d, i) => <span key={i} className="absolute top-[26px] size-3 rounded-full" style={{ left: x(d.date) + 2, background: d.color }} title={fmtDate(d.date)} />)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">
        {[["Prep", "#9bb9b6"], ["Press week", "var(--t-speaker)"], ["Episode drop", "var(--t-reveal)"], ["After", "#7aa7a3"]].map(([l, c]) => (
          <li key={l} className="flex items-center gap-1.5"><span className="size-3 rounded" style={{ background: c }} />{l}</li>
        ))}
        <li className="flex items-center gap-1.5"><span className="h-3 w-0.5 bg-hot" />Today</li>
      </ul>
    </>
  );
}
