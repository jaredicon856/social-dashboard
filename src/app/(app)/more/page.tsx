import Link from "next/link";
import { Building2, ChartNoAxesGantt, ChevronRight, CircleHelp, FileStack, Layers, LogOut, Settings } from "lucide-react";
import { signOut } from "@/lib/actions";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "More" };

const LINKS = [
  { href: "/help", label: "Help", sub: "How to use this, step by step", icon: CircleHelp },
  { href: "/internal", label: "Internal", sub: "Speaker Island's own posts and weekly plan", icon: Building2 },
  { href: "/seasons", label: "Seasons", sub: "Cohorts, start dates and reveal schedules", icon: Layers },
  { href: "/timeline", label: "Timeline", sub: "Every cycle on one horizontal view", icon: ChartNoAxesGantt },
  { href: "/templates", label: "Templates", sub: "The steps behind every plan", icon: FileStack },
  { href: "/settings", label: "Settings", sub: "Team, times, feed mix and rules", icon: Settings },
];

export default function MorePage() {
  return (
    <>
      <PageHeader title="More" />
      <ul className="space-y-2.5">
        {LINKS.map(({ href, label, sub, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 active:scale-[.99] transition">
              <span className="grid size-12 place-items-center rounded-xl bg-accent-soft text-accent"><Icon size={22} /></span>
              <span className="flex-1 min-w-0"><span className="block font-semibold">{label}</span><span className="block text-sm text-muted">{sub}</span></span>
              <ChevronRight size={18} className="text-muted" />
            </Link>
          </li>
        ))}
      </ul>
      <form action={signOut} className="mt-6">
        <button className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface font-bold text-hot active:scale-[.99]">
          <LogOut size={18} /> Sign out
        </button>
      </form>
    </>
  );
}
