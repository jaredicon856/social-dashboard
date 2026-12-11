import { CalendarDays, CheckCheck, Layers } from "lucide-react";
import { Logo } from "@/components/Logo";
import { GoogleButton } from "./GoogleButton";
import { EmailForm } from "./EmailForm";

export const metadata = { title: "Sign in" };

const DAYS = [
  { d: "Mon", n: 14, chips: [["#c8895a", "Organic"]] },
  { d: "Tue", n: 15, chips: [["#8e3b90", "Spotlight"], ["#3b64b0", "Story"]] },
  { d: "Wed", n: 16, chips: [["#0e97b8", "Cast reveal"]] },
  { d: "Thu", n: 17, chips: [["#8e3b90", "Episode drop"]], hot: true },
  { d: "Fri", n: 18, chips: [] },
];

function Preview() {
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-[520px] select-none">
      <div className="rounded-[28px] border border-white/70 bg-white/80 p-4 shadow-[0_30px_80px_-30px_rgba(58,34,56,.45)] backdrop-blur md:p-5">
        <div className="flex items-center justify-between px-1 pb-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[.14em] text-muted">This week</p>
            <p className="display text-xl">Dec 14 – 20</p>
          </div>
          <span className="rounded-full bg-sun-soft px-3 py-1 text-xs font-bold text-[#7a5a14]">3 to approve</span>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {DAYS.map((x) => (
            <div key={x.d} className={`min-h-[132px] rounded-2xl p-2 ${x.hot ? "bg-accent-soft" : "bg-surface-2"}`}>
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">{x.d}</p>
              <p className="display text-lg leading-none mb-2">{x.n}</p>
              <div className="space-y-1">
                {x.chips.map(([c, l]) => (
                  <p key={l} className="truncate rounded-lg px-1.5 py-1 text-[10px] font-bold text-white" style={{ background: c }}>{l}</p>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-ink p-3.5 text-white">
          <span className="grid size-10 place-items-center rounded-xl bg-white/12"><CheckCheck size={20} /></span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold">Approve this week</p>
            <p className="text-xs text-white/65">Episode drop and 2 more</p>
          </div>
          <span className="rounded-full bg-white px-3.5 py-1.5 text-xs font-extrabold text-ink">Approve</span>
        </div>
      </div>
      <div className="absolute -right-2 -top-7 hidden rotate-[3deg] rounded-2xl bg-white px-3.5 py-2.5 shadow-[0_18px_40px_-18px_rgba(14,151,184,.6)] sm:block">
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Episode in</p>
        <p className="display text-2xl leading-none brand-text">6 days</p>
      </div>
    </div>
  );
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="relative min-h-dvh overflow-hidden bg-bg">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -right-40 -top-40 size-[520px] rounded-full bg-[#8e3b90]/20 blur-[110px]" />
        <div className="absolute -left-40 top-1/3 size-[460px] rounded-full bg-[#0e97b8]/20 blur-[110px]" />
        <div className="absolute -bottom-48 right-1/4 size-[460px] rounded-full bg-[#c8895a]/25 blur-[120px]" />
      </div>

      <div className="relative mx-auto grid min-h-dvh w-full max-w-6xl items-center gap-10 px-6 py-10 md:grid-cols-[1.05fr_1fr] md:gap-14 md:px-10">
        <section className="pt-2 md:pt-0">
          <Logo height={96} />
          <h1 className="display mt-8 text-[44px] leading-[.98] md:text-[68px]">
            Every post.<br />
            <span className="brand-text">One plan.</span>
          </h1>
          <p className="mt-5 max-w-md text-[17px] leading-relaxed text-muted">
            Plan, approve and schedule the social posts for each Speaker Island episode, from the first teaser to the final reshare.
          </p>

          <div className="mt-8 max-w-sm">
            <GoogleButton />
            <div className="my-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-muted">
              <span className="h-px flex-1 bg-line" />or use email<span className="h-px flex-1 bg-line" />
            </div>
            <EmailForm />
            {error && (
              <p role="alert" className="mt-4 rounded-xl bg-hot-soft px-4 py-3 text-sm text-hot">
                Sign-in didn&apos;t finish. Try again, or ask Jared to check your email is on the team list.
              </p>
            )}
            <p className="mt-4 text-xs text-muted">Team only. Your email must be on the approved list.</p>
          </div>

          <ul className="mt-10 grid max-w-md gap-3 text-[14px] font-semibold">
            {[
              [Layers, "A full spotlight plan for every cast member, built from the episode date"],
              [CalendarDays, "One calendar for spotlights, reveals and organic posts"],
              [CheckCheck, "Approve a whole week in a single tap"],
            ].map(([Icon, t], i) => {
              const I = Icon as typeof Layers;
              return (
                <li key={i} className="flex items-center gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-accent shadow-sm ring-1 ring-line"><I size={18} /></span>
                  <span className="text-ink/80">{t as string}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="pb-6 md:pb-0"><Preview /></section>
      </div>
    </main>
  );
}
