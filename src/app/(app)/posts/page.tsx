import { loadWorkspace } from "@/lib/data";
import { cycleKinds, kindOf, todayIso } from "@/lib/ui";
import { PostsList } from "@/components/PostsList";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Posts" };

export default async function PostsPage({ searchParams }: { searchParams: Promise<{ cast?: string; phase?: string; status?: string }> }) {
  const sp = await searchParams;
  const w = await loadWorkspace();
  const kinds = cycleKinds(w);
  const names = new Map(w.cast.map((c) => [c.id, c.name]));
  const rows = w.posts.map((p) => ({
    id: p.id, title: p.title, date: p.scheduled_date, time: p.scheduled_time, kind: kindOf(p, kinds), status: p.status, castId: p.cast_member_id,
    castName: p.cast_member_id ? names.get(p.cast_member_id) ?? null : null, platforms: w.platforms.filter((x) => x.post_id === p.id).map((x) => x.platform),
    placement: p.placement, mix: p.mix, owner: p.owner_text, phase: p.phase,
  }));
  return (
    <>
      <PageHeader help="posts" title="Posts" sub="Every post in order. Select several to approve a batch." />
      <PostsList rows={rows} cast={w.cast.map((c) => ({ id: c.id, name: c.name }))} today={todayIso()} readOnly={w.readOnly} initial={sp} />
    </>
  );
}
