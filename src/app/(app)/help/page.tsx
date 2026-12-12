import Link from "next/link";
import { HELP, POST_TABS, STATUSES } from "@/lib/help";
import { Card, PageHeader, StatusBadge } from "@/components/ui";

export const metadata = { title: "Help" };

const STEPS = [
  ["Add a person", "Go to Cast and tap Add cast member. Enter their name and episode date. The app builds their full plan, about 16 posts and tasks, counted from that date.", "/cast"],
  ["Fill in each post", "Open a post. Write the caption, attach the media, and move the status forward.", "/posts"],
  ["Approve", "Posts marked Ready for approval appear on Home under Needs approval. Approve them one by one, or approve the whole week.", "/"],
  ["Publish it yourself", "The app does not post for you. When a post is due, publish it on the platform, then mark it Live.", "/calendar"],
  ["Watch the calendar", "Calendar shows everything. If an episode date changes, change it once and the whole plan moves with it.", "/calendar"],
] as const;

export default function HelpPage() {
  return (
    <>
      <PageHeader title="How to use this" sub="The whole job in five steps, plus what each screen is for." />
      <ol className="grid gap-3 md:grid-cols-2">
        {STEPS.map(([t, b, href], i) => (
          <li key={t}>
            <Link href={href} className="flex h-full gap-4 rounded-[var(--radius)] border border-line bg-surface p-5 transition hover:border-accent/40">
              <span className="display grid size-10 shrink-0 place-items-center rounded-2xl bg-accent-soft text-lg text-accent">{i + 1}</span>
              <span><span className="block font-bold">{t}</span><span className="mt-1 block text-sm leading-relaxed text-muted">{b}</span></span>
            </Link>
          </li>
        ))}
      </ol>

      <h2 className="display mb-3 mt-10 text-2xl">What each screen is for</h2>
      <div className="grid gap-3 md:grid-cols-2">
        {Object.entries(HELP).map(([k, h]) => (
          <Card key={k} className="p-5">
            <p className="font-bold">{h.title}</p>
            <div className="mt-1.5 space-y-2 text-sm leading-relaxed text-muted">{h.body.map((p) => <p key={p}>{p}</p>)}</div>
          </Card>
        ))}
      </div>

      <h2 className="display mb-3 mt-10 text-2xl">Inside a post</h2>
      <Card className="divide-y divide-line">
        {POST_TABS.map(([t, d]) => (
          <div key={t} className="flex gap-4 p-4"><span className="w-24 shrink-0 font-bold">{t}</span><span className="text-sm text-muted">{d}</span></div>
        ))}
      </Card>

      <h2 className="display mb-3 mt-10 text-2xl">What the statuses mean</h2>
      <Card className="divide-y divide-line">
        {STATUSES.map(([s, d]) => (
          <div key={s} className="flex items-center gap-4 p-4">
            <span className="w-40 shrink-0"><StatusBadge status={s} /></span>
            <span className="text-sm text-muted">{d}</span>
          </div>
        ))}
      </Card>
      <p className="mt-6 text-sm text-muted">Stuck on something this page does not cover? Ask Jared.</p>
    </>
  );
}
