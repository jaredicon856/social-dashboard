import { HelpButton } from "./HelpButton";
import clsx from "clsx";
import { KIND_META, PLATFORM_LABEL, STATUS_STYLE, type Kind } from "@/lib/ui";

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const s = STATUS_STYLE[status] ?? STATUS_STYLE.Idea;
  return (
    <span className={clsx("inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none whitespace-nowrap", className)} style={{ background: s.bg, color: s.fg }}>
      {status}
    </span>
  );
}

export function KindDot({ kind, size = 9 }: { kind: Kind; size?: number }) {
  return <span aria-hidden className="inline-block rounded-full shrink-0" style={{ width: size, height: size, background: KIND_META[kind].color }} />;
}

export function Platforms({ list }: { list: string[] }) {
  return (
    <span className="inline-flex gap-1">
      {list.map((p) => (
        <span key={p} className="rounded-md bg-surface2 border border-line px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-muted">{PLATFORM_LABEL[p] ?? p}</span>
      ))}
    </span>
  );
}

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  const custom = className ?? "";
  return (
    <section className={clsx("rounded-[var(--radius)] border shadow-[0_1px_0_rgba(28,27,24,.03)]", !/\bbg-/.test(custom) && "bg-surface", !/\bborder-/.test(custom) && "border-line", custom)}>
      {children}
    </section>
  );
}

export function SectionTitle({ children, aside, hint }: { children: React.ReactNode; aside?: React.ReactNode; hint?: string }) {
  return (
    <div className="mb-3">
      <div className="flex items-end justify-between gap-3">
        <h2 className="display text-xl font-semibold">{children}</h2>
        {aside}
      </div>
      {hint && <p className="mt-0.5 text-[13px] text-muted">{hint}</p>}
    </div>
  );
}

export function PageHeader({ title, sub, actions, help }: { title: string; sub?: string; actions?: React.ReactNode; help?: string }) {
  return (
    <header className="flex items-start justify-between gap-4 mb-5 md:mb-7">
      <div className="min-w-0">
        <h1 className="display flex items-center gap-2.5 text-[28px] md:text-[34px] leading-tight font-semibold">{title}{help && <HelpButton k={help} />}</h1>
        {sub && <p className="text-muted text-sm mt-1">{sub}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </header>
  );
}

export const btn = {
  primary: "inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-accent text-white text-sm font-semibold active:scale-[.98] transition disabled:opacity-50",
  ink: "inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-ink text-white text-sm font-semibold active:scale-[.98] transition disabled:opacity-50",
  ghost: "inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-line bg-surface text-sm font-semibold hover:bg-surface2 active:scale-[.98] transition disabled:opacity-50",
  small: "inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg border border-line bg-surface text-[13px] font-semibold hover:bg-surface2 active:scale-[.98] transition disabled:opacity-50",
};
export const field = "w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-[15px] placeholder:text-[#a9a393] focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20";

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line px-6 py-10 text-center">
      <p className="font-semibold">{title}</p>
      {children && <p className="text-sm text-muted mt-1">{children}</p>}
    </div>
  );
}
