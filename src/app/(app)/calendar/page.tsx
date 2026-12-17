import { loadWorkspace } from "@/lib/data";
import { cycleKinds, kindOf, todayIso } from "@/lib/ui";
import { CalendarView } from "@/components/CalendarView";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Calendar" };

export default async function CalendarPage() {
  const w = await loadWorkspace();
  const kinds = cycleKinds(w);
  const posts = w.posts.map((p) => ({
    id: p.id, title: p.title, date: p.scheduled_date, time: p.scheduled_time, kind: kindOf(p, kinds), status: p.status,
    castId: p.cast_member_id, platforms: w.platforms.filter((x) => x.post_id === p.id).map((x) => x.platform), locked: p.date_locked, scope: (p.cast_member_id || p.cohort_id ? "cast" : "internal") as "cast" | "internal",
  }));
  return (
    <>
      <PageHeader help="calendar" title="Calendar" sub="Everything scheduled across the account. Drag a card on desktop to move it." />
      <CalendarView posts={posts} cast={w.cast.map((c) => ({ id: c.id, name: c.name }))} today={todayIso()} readOnly={w.readOnly} showScope />
    </>
  );
}
