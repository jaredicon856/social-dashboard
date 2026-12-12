import Link from "next/link";
import { loadWorkspace } from "@/lib/data";
import { addDays, diffDays, mondayOf } from "@/lib/scheduling";
import { KIND_META, cycleKinds, fmtDate, kindOf, todayIso, type Kind } from "@/lib/ui";
import { Card, PageHeader } from "@/components/ui";

export const metadata = { title: "Timeline" };

const RANGES = [8, 12, 26];

export default async function TimelinePage({ searchParams }: { searchParams: Promise<{ weeks?: string }> }) {
  const { weeks: wq } = await searchParams;
  const WEEKS = RANGES.includes(Number(wq)) ? Number(wq) : 12;
  const w = await loadWorkspace();
  const today = todayIso();
  const start = addDays(mondayOf(today), -7);
  const total = WEEKS * 7;
  const end = addDays(start, total - 1);
  const pct = (d: string) => (diffDays(d, start) / total) * 100;
  const kinds = cycleKinds(w);
  const weeks = Array.from({ length: WEEKS }, (_, i) => addDays(start, i * 7));

  const groups = [
    { label: "Prep and approval", phases: ["Prep", "Approve"] },
    { label: "Press week", phases: ["Pre-episode / Press"] },
    { label: "Episode drop", phases: ["Episode"] },
    { label: "After the episode", phases: ["Post-episode", "Upsell", "Review"] },
  ];

  type Row = { key: string; label: string; sub?: string; bars?: { from: string; to: string; color: string; href: string; n: number; label: string }[]; dots?: { date: string; color: string }[] };
  const rows: Row[] = [];
  for (const m of w.cast) {
    const mine = w.posts.filter((p) => p.cast_member_id === m.id);
    rows.push({
      key: m.id, label: m.name, sub: "Spotlight",
      bars: groups.flatMap((g, i) => {
        const ps = mine.filter((p) => g.phases.includes(p.phase ?? ""));
        if (!ps.length) return [];
        const dates = ps.map((p) => p.scheduled_date).sort();
        return [{ from: dates[0], to: dates.at(-1)!, color: ["#9bb9b6", "var(--t-speaker)", "var(--t-reveal)", "#7aa7a3"][i], href: `/posts?cast=${m.id}`, n: ps.length, label: g.label }];
      }),
    });
  }
  for (const c of w.cohorts.filter((c) => w.posts.some((p) => p.cohort_id === c.id))) {
    const ps = w.posts.filter((p) => p.cohort_id === c.id);
    const dates = ps.map((p) => p.scheduled_date).sort();
    rows.push({ key: c.id, label: `${c.name} reveals`, sub: "Cast reveals", bars: [{ from: dates[0], to: dates.at(-1)!, color: "var(--t-reveal)", href: "/calendar", n: ps.length, label: "Reveal posts" }] });
  }
  (["organic", "story", "reshare"] as Kind[]).forEach((k) => {
    const ps = w.posts.filter((p) => kindOf(p, kinds) === k && p.scheduled_date >= start && p.scheduled_date <= end);
    if (ps.length) rows.push({ key: k, label: w.settings.labels.kinds[k].label, sub: "Weekly rhythm", dots: ps.map((p) => ({ date: p.scheduled_date, color: KIND_META[k].color })) });
  });

  const todayPct = pct(today) + 50 / total;
  const barLeft = (d: string) => Math.max(0, pct(d));
  const barRight = (d: string) => Math.min(100, pct(d) + 100 / total);

  return (
    <>
      <PageHeader
        help="timeline"
        title="Timeline"
        sub="Every plan on one line, so nothing piles up on the same day."
        actions={
          <div className="inline-flex rounded-xl border border-line bg-surface p-1" role="group" aria-label="Range">
            {RANGES.map((r) => (
              <Link key={r} href={`/timeline?weeks=${r}`} replace scroll={false}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${r === WEEKS ? "bg-ink text-white" : "text-muted hover:text-ink"}`}>{r} wks</Link>
            ))}
          </div>
        }
      />
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <div className="relative min-w-[880px]">
            <div className="flex sticky top-0 z-20 border-b border-line bg-surface">
              <div className="sticky left-0 z-30 w-[176px] shrink-0 border-r border-line bg-surface" />
              <div className="relative flex-1">
                <div className="flex">
                  {weeks.map((wk) => (
                    <div key={wk} className={`flex-1 border-l border-line px-2.5 py-3 text-[11px] font-bold uppercase tracking-wider first:border-l-0 ${wk === mondayOf(today) ? "bg-sun-soft text-accent" : "text-muted"}`}>
                      {fmtDate(wk, { month: "short", day: "numeric" })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            {rows.map((r) => (
              <div key={r.key} className="flex min-h-[104px] border-b border-line last:border-0 lg:min-h-[112px]">
                <div className="sticky left-0 z-10 flex w-[176px] shrink-0 flex-col justify-center border-r border-line bg-surface px-4 py-3">
                  <p className="text-[15px] font-bold leading-tight">{r.label}</p>
                  <p className="mt-0.5 text-xs text-muted">{r.sub}</p>
                </div>
                <div className="relative flex-1">
                  {weeks.map((wk, i) => <span key={wk} className="absolute inset-y-0 border-l border-line/70" style={{ left: `${(i / WEEKS) * 100}%` }} />)}
                  <span className="absolute inset-y-0 z-[5] w-0.5 bg-hot" style={{ left: `${todayPct}%` }} aria-label="Today" />
                  {r.bars?.map((b, i) => {
                    const l = barLeft(b.from), rr = barRight(b.to);
                    if (rr <= 0 || l >= 100) return null;
                    return (
                      <Link key={i} href={b.href}
                        className="absolute flex h-9 -translate-y-1/2 items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-xl px-3 text-xs font-bold text-white shadow-sm transition hover:brightness-110"
                        style={{ top: (r.bars?.length ?? 0) > 1 ? (i % 2 === 0 ? "30%" : "70%") : "50%", left: `${l}%`, width: `max(${rr - l}%, 56px)`, background: b.color }} title={`${b.label}: ${fmtDate(b.from)} to ${fmtDate(b.to)}`}>
                        <span className="truncate">{b.label}</span><span className="opacity-80">{b.n}</span>
                      </Link>
                    );
                  })}
                  {r.dots?.map((d, i) => <span key={i} className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white" style={{ left: `${pct(d.date) + 50 / total}%`, background: d.color }} title={fmtDate(d.date)} />)}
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
