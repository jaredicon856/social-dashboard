import { loadWorkspace } from "@/lib/data";
import { cycleKinds, kindOf, todayIso } from "@/lib/ui";
import { PostsList } from "@/components/PostsList";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Posts" };

export default async function PostsPage({ searchParams }: { searchParams: Promise<{ cast?: string; phase?: string; status?: string; view?: string; scope?: string }> }) {
  const sp = await searchParams;
  const w = await loadWorkspace();
  const kinds = cycleKinds(w);
  const names = new Map(w.cast.map((c) => [c.id, c.name]));
  const thumbs = new Map<string, (typeof w.media)[number]>();
  const rank = (m: { kind: string | null; mime: string | null }) => (m.kind === "cover" ? 0 : m.kind === "image" || (m.mime ?? "").startsWith("image/") ? 1 : m.kind === "video" ? 2 : 3);
  for (const m of w.media) { if (!m.storage_path) continue; const cur = thumbs.get(m.post_id); if (!cur || rank(m) < rank(cur)) thumbs.set(m.post_id, m); }
  const rows = w.posts.map((p) => ({
    id: p.id, title: p.title, date: p.scheduled_date, time: p.scheduled_time, kind: kindOf(p, kinds), status: p.status, castId: p.cast_member_id,
    castName: p.cast_member_id ? names.get(p.cast_member_id) ?? null : null, platforms: w.platforms.filter((x) => x.post_id === p.id).map((x) => x.platform),
    placement: p.placement, mix: p.mix, owner: p.owner_text, phase: p.phase, thumb: thumbs.get(p.id) ?? null, scope: (p.cast_member_id || p.cohort_id ? "cast" : "internal") as "cast" | "internal",
  }));
  return (
    <>
      <PageHeader help="posts" title="Posts" sub="Every post in order. Select several to approve a batch." />
      <PostsList rows={rows} cast={w.cast.map((c) => ({ id: c.id, name: c.name }))} today={todayIso()} readOnly={w.readOnly} initial={sp} showScope />
    </>
  );
}
