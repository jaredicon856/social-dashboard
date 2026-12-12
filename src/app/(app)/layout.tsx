import { loadWorkspace } from "@/lib/data";
import { BottomNav, SideNav } from "@/components/Nav";
import { PostSheet } from "@/components/PostSheet";
import { Logo } from "@/components/Logo";
import { LabelsProvider } from "@/components/LabelsContext";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const w = await loadWorkspace();
  const pending = w.posts.filter((p) => p.status === "Ready for approval").length;
  return (
    <LabelsProvider labels={w.settings.labels} contentTypes={w.contentTypes.map((c) => c.name)} people={Object.fromEntries(w.allowed.filter((a) => a.display_name).map((a) => [a.email.toLowerCase(), a.display_name as string]))}>
    <div className="min-h-dvh" style={Object.fromEntries(Object.entries(w.settings.labels.kinds).map(([k, v]) => [`--t-${k}`, v.color])) as React.CSSProperties}>
      <SideNav pending={pending} email={w.user.email} />
      <div className="md:hidden px-5 pt-[max(env(safe-area-inset-top),14px)] pb-1"><Logo height={52} /></div>
      <main className="px-4 pt-4 pb-28 md:pl-[calc(16rem+2.5rem)] md:pr-10 md:pt-9 md:pb-16">
        <div className="mx-auto w-full max-w-[1440px]">
          {w.readOnly && <p className="mb-4 rounded-xl bg-sun-soft text-[#7a5200] px-4 py-2.5 text-sm font-medium">Demo data. Changes are not saved.</p>}
          {children}
        </div>
      </main>
      <BottomNav pending={pending} />
      <PostSheet
        posts={w.posts} platforms={w.platforms} media={w.media} cast={w.cast} cycles={w.cycles}
        readOnly={w.readOnly} standingTags={w.settings.standing_tags} hashtagSets={w.hashtagSets}
        defaultHashtagSetId={w.settings.default_hashtag_set_id} me={w.user.email}
      />
    </div>
    </LabelsProvider>
  );
}
