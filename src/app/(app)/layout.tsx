import { loadWorkspace } from "@/lib/data";
import { BottomNav, SideNav } from "@/components/Nav";
import { PostSheet } from "@/components/PostSheet";
import { Logo } from "@/components/Logo";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const w = await loadWorkspace();
  const pending = w.posts.filter((p) => p.status === "Ready for approval").length;
  return (
    <div className="min-h-dvh">
      <SideNav pending={pending} email={w.user.email} />
      <div className="md:hidden px-5 pt-[max(env(safe-area-inset-top),14px)] pb-1"><Logo height={52} /></div>
      <main className="md:pl-64 px-4 md:px-10 pt-4 md:pt-9 pb-28 md:pb-16 max-w-[1280px] mx-auto md:mx-0 md:max-w-none">
        <div className="max-w-[1100px]">
          {w.readOnly && <p className="mb-4 rounded-xl bg-sun-soft text-[#7a5200] px-4 py-2.5 text-sm font-medium">Demo data. Changes are not saved.</p>}
          {children}
        </div>
      </main>
      <BottomNav pending={pending} />
      <PostSheet
        posts={w.posts} platforms={w.platforms} media={w.media} cast={w.cast} cycles={w.cycles}
        readOnly={w.readOnly} standingTags={w.settings.standing_tags}
      />
    </div>
  );
}
