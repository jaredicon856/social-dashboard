import Link from "next/link";
import { loadWorkspace } from "@/lib/data";
import { cycleKinds, kindOf, todayIso } from "@/lib/ui";
import { PostsList } from "@/components/PostsList";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Internal" };

export default async function InternalPage() {
  const w = await loadWorkspace();
  const kinds = cycleKinds(w);
  // Speaker Island's own posts: nothing attached to a cast member or a cohort.
  const rows = w.posts.filter((p) => !p.cast_member_id && !p.cohort_id && p.item_kind === "post").map((p) => ({
    id: p.id, title: p.title, date: p.scheduled_date, time: p.scheduled_time, kind: kindOf(p, kinds), status: p.status, castId: null, castName: null,
    platforms: w.platforms.filter((x) => x.post_id === p.id).map((x) => x.platform), placement: p.placement, mix: p.mix, owner: p.owner_text, phase: p.phase,
    thumb: w.media.find((m) => m.post_id === p.id && m.storage_path) ?? null,
  }));
  const weekly = w.templates.find((t) => t.kind === "organic_week" && t.active !== false);
  return (
    <>
      <PageHeader title="Internal" sub="Speaker Island's own accounts: the posts we plan for ourselves, apart from any speaker." />
      {weekly && <p className="mb-4 text-sm"><Link href={`/templates/${weekly.id}`} className="font-semibold text-accent">Edit the weekly plan: {weekly.name} →</Link></p>}
      <PostsList rows={rows} cast={[]} today={todayIso()} readOnly={w.readOnly} initial={{}} internal />
    </>
  );
}
