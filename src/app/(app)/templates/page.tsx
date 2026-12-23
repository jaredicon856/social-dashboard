import Link from "next/link";
import { CalendarRange, ChevronRight, Repeat, Users } from "lucide-react";
import { loadWorkspace } from "@/lib/data";
import { NewTemplate } from "@/components/ManageItem";
import { PageHeader } from "@/components/ui";
import { ANCHORS, anchorOf } from "@/lib/types";

export const metadata = { title: "Templates" };

const META = {
  speaker_cycle: { icon: Users, blurb: "The steps for one cast member, counted from their episode date." },
  organic_week: { icon: Repeat, blurb: "The weekly rhythm of behind the scenes, marketing and inspiration posts." },
  cohort_reveal: { icon: CalendarRange, blurb: "The steps for introducing a cohort, counted back from its start date." },
} as const;

export default async function TemplatesPage() {
  const w = await loadWorkspace();
  return (
    <>
      <PageHeader help="templates" title="Templates" sub="The rules behind every plan. Make your own, copy one, or edit the steps. Plans you already made don't change." actions={<NewTemplate templates={w.templates} readOnly={w.readOnly} />} />
      <div className="space-y-9">
        <Section title="Cast" sub="Plans for speakers and cohorts. Each is counted from a date." list={w.templates.filter((t) => t.kind !== "organic_week")} w={w} />
        <Section title="Internal" sub="Speaker Island's own accounts. These feed the Internal page." list={w.templates.filter((t) => t.kind === "organic_week")} w={w} />
      </div>
    </>
  );
}

function Section({ title, sub, list, w }: { title: string; sub: string; list: Awaited<ReturnType<typeof loadWorkspace>>["templates"]; w: Awaited<ReturnType<typeof loadWorkspace>> }) {
  return (
    <section>
      <h2 className="display text-2xl font-semibold">{title}</h2>
      <p className="text-sm text-muted mb-3">{sub}</p>
      {list.length === 0 ? <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">No {title.toLowerCase()} templates yet.</p> : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((t) => {
            const steps = w.steps.filter((s) => s.template_id === t.id);
            const posts = steps.filter((s) => s.item_kind === "post").length;
            const used = w.cycles.filter((c) => c.template_id === t.id).length;
            const Icon = META[t.kind].icon;
            return (
              <li key={t.id}>
                <Link href={`/templates/${t.id}`} className="group block h-full rounded-[var(--radius)] border border-line bg-surface p-5 hover:border-accent/40 active:scale-[.995] transition">
                  <span className="grid size-11 place-items-center rounded-2xl bg-accent-soft text-accent"><Icon size={22} /></span>
                  <h2 className="display text-2xl font-semibold mt-4">{t.name}{t.active === false && <span className="ml-2 align-middle rounded-full bg-black/5 px-2 py-0.5 font-sans text-[11px] font-bold uppercase tracking-wider text-muted">Archived</span>}</h2>
                  <p className="text-sm text-muted mt-1 leading-relaxed">{anchorOf(t) ? ANCHORS[anchorOf(t)!].blurb : META[t.kind].blurb}</p>
                  <p className="mt-4 text-sm font-semibold">{steps.length} {steps.length === 1 ? "step" : "steps"} <span className="font-normal text-muted">· {posts} {posts === 1 ? "post" : "posts"}, {steps.length - posts} {steps.length - posts === 1 ? "task" : "tasks"}</span></p>
                  <p className="mt-1 flex items-center text-xs text-muted">Used by {used} {used === 1 ? "plan" : "plans"}<ChevronRight size={16} className="ml-auto text-accent group-hover:translate-x-0.5 transition" /></p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
