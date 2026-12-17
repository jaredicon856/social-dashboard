"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import type { LucideIcon } from "lucide-react";
import { CalendarDays, ChartNoAxesGantt, CircleHelp, Ellipsis, FileStack, Building2, House, Layers, ListChecks, LogOut, Settings, Users } from "lucide-react";
import { signOut } from "@/lib/actions";
import { Logo } from "./Logo";

const ITEMS = [
  { href: "/", label: "Home", icon: House },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/posts", label: "Posts", icon: ListChecks },
  { href: "/cast", label: "Cast", icon: Users },
  { href: "/internal", label: "Internal", icon: Building2 },
  { href: "/seasons", label: "Seasons", icon: Layers },
  { href: "/timeline", label: "Timeline", icon: ChartNoAxesGantt },
  { href: "/templates", label: "Templates", icon: FileStack },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/help", label: "Help", icon: CircleHelp },
];
const MORE_PATHS = ["/more", "/internal", "/help", "/settings", "/timeline", "/seasons", "/templates"];
const MOBILE = [...ITEMS.slice(0, 4), { href: "/more", label: "More", icon: Ellipsis }];

const active = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

/** Lights up the moment a link is clicked, before the next page has loaded. */
function SideItem({ on, icon: Icon, label, badge }: { on: boolean; icon: LucideIcon; label: string; badge?: number }) {
  const { pending } = useLinkStatus();
  const lit = on || pending;
  return (
    <span className={clsx("flex items-center gap-3 rounded-xl px-3 h-11 text-[15px] font-semibold transition-colors duration-150", lit ? "bg-ink text-white" : "text-ink/75 hover:bg-black/5", pending && !on && "opacity-80")}>
      <Icon size={19} strokeWidth={lit ? 2.2 : 1.8} />
      <span className="flex-1">{label}</span>
      {!!badge && <span className={clsx("rounded-full px-2 py-0.5 text-[11px] font-bold", lit ? "bg-white/20" : "bg-sun text-ink")}>{badge}</span>}
    </span>
  );
}

function TabItem({ on, icon: Icon, label, badge }: { on: boolean; icon: LucideIcon; label: string; badge?: number }) {
  const { pending } = useLinkStatus();
  const lit = on || pending;
  return (
    <span className="relative flex h-[60px] flex-col items-center justify-center gap-1">
      <span className={clsx("grid h-7 w-12 place-items-center rounded-full transition-colors duration-150", lit && "bg-accent-soft text-accent")}>
        <Icon size={21} strokeWidth={lit ? 2.3 : 1.8} />
      </span>
      <span className={clsx("text-[10.5px] font-semibold", lit ? "text-accent" : "text-muted")}>{label}</span>
      {!!badge && <span className="absolute top-1.5 left-[calc(50%+8px)] grid h-4 min-w-4 place-items-center rounded-full bg-hot px-1 text-[10px] font-bold text-white">{badge}</span>}
    </span>
  );
}

export function SideNav({ pending, email }: { pending: number; email: string }) {
  const path = usePathname();
  return (
    <aside className="hidden md:flex fixed inset-y-0 left-0 w-64 flex-col border-r border-line bg-bg px-4 py-6">
      <div className="mb-8 ml-3 flex w-fit flex-col items-center pt-1">
        <Logo height={68} badge={false} />
        <span className="mt-1 rounded-full bg-ink px-3 py-[3px] text-[9px] font-bold uppercase tracking-[.18em] text-white">Social planner</span>
      </div>
      <nav className="flex flex-col gap-1" aria-label="Main">
        {ITEMS.map(({ href, label, icon }) => (
          <Link key={href} href={href} aria-current={active(path, href) ? "page" : undefined} className="block">
            <SideItem on={active(path, href)} icon={icon} label={label} badge={href === "/posts" ? pending : undefined} />
          </Link>
        ))}
      </nav>
      <div className="mt-auto rounded-2xl border border-line bg-surface p-3">
        <div className="flex items-center gap-2.5">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-extrabold uppercase text-accent">{email[0]}</span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Signed in</p>
            <p className="truncate text-[13px] font-semibold" title={email}>{email}</p>
          </div>
        </div>
        <form action={signOut} className="mt-3">
          <button className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-line text-sm font-bold text-ink/80 transition hover:border-hot/40 hover:bg-hot-soft hover:text-hot">
            <LogOut size={16} /> Sign out
          </button>
        </form>
      </div>
    </aside>
  );
}

export function BottomNav({ pending }: { pending: number }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-line bg-bg/95 backdrop-blur safe-bottom">
      <ul className="grid grid-cols-5">
        {MOBILE.map(({ href, label, icon }) => {
          const on = href === "/more" ? MORE_PATHS.some((m) => active(path, m)) : active(path, href);
          return (
            <li key={href}>
              <Link href={href} aria-current={on ? "page" : undefined} className="block">
                <TabItem on={on} icon={icon} label={label} badge={href === "/posts" ? pending : undefined} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
