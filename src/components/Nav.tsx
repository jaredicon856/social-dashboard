"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { CalendarDays, ChartNoAxesGantt, Ellipsis, FileStack, House, Layers, ListChecks, Settings, Users } from "lucide-react";
import { Logo } from "./Logo";

const ITEMS = [
  { href: "/", label: "Home", icon: House },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/posts", label: "Posts", icon: ListChecks },
  { href: "/cast", label: "Cast", icon: Users },
  { href: "/seasons", label: "Seasons", icon: Layers },
  { href: "/timeline", label: "Timeline", icon: ChartNoAxesGantt },
  { href: "/templates", label: "Templates", icon: FileStack },
  { href: "/settings", label: "Settings", icon: Settings },
];
const MORE_PATHS = ["/more", "/settings", "/timeline", "/seasons", "/templates"];
const MOBILE = [...ITEMS.slice(0, 4), { href: "/more", label: "More", icon: Ellipsis }];

const active = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

export function SideNav({ pending, email }: { pending: number; email: string }) {
  const path = usePathname();
  return (
    <aside className="hidden md:flex fixed inset-y-0 left-0 w-64 flex-col border-r border-line bg-bg px-4 py-6">
      <div className="px-2 mb-8"><Logo height={76} /></div>
      <nav className="flex flex-col gap-1">
        {ITEMS.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={active(path, href) ? "page" : undefined}
            className={clsx("flex items-center gap-3 rounded-xl px-3 h-11 text-[15px] font-medium transition",
              active(path, href) ? "bg-ink text-white" : "text-ink/75 hover:bg-black/5")}>
            <Icon size={19} strokeWidth={active(path, href) ? 2.2 : 1.8} />
            <span className="flex-1">{label}</span>
            {href === "/posts" && pending > 0 && (
              <span className={clsx("rounded-full px-2 py-0.5 text-[11px] font-bold", active(path, href) ? "bg-white/20" : "bg-sun text-ink")}>{pending}</span>
            )}
          </Link>
        ))}
      </nav>
      <div className="mt-auto px-3 text-xs text-muted truncate" title={email}>{email}</div>
    </aside>
  );
}

export function BottomNav({ pending }: { pending: number }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-line bg-bg/95 backdrop-blur safe-bottom">
      <ul className="grid grid-cols-5">
        {MOBILE.map(({ href, label, icon: Icon }) => {
          const on = href === "/more" ? MORE_PATHS.some((m) => active(path, m)) : active(path, href);
          return (
            <li key={href}>
              <Link href={href} aria-current={on ? "page" : undefined} className="flex flex-col items-center justify-center gap-1 h-[60px] relative">
                <span className={clsx("grid place-items-center h-7 w-12 rounded-full transition", on && "bg-accent-soft text-accent")}>
                  <Icon size={21} strokeWidth={on ? 2.3 : 1.8} />
                </span>
                <span className={clsx("text-[10.5px] font-semibold", on ? "text-accent" : "text-muted")}>{label}</span>
                {href === "/posts" && pending > 0 && <span className="absolute top-1.5 left-[calc(50%+8px)] min-w-4 h-4 rounded-full bg-hot text-white text-[10px] font-bold grid place-items-center px-1">{pending}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
