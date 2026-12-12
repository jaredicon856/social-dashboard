"use client";

import clsx from "clsx";
import { Check, CircleAlert, CircleCheck, Minus } from "lucide-react";
import type { CheckFailure } from "@/lib/scheduling";
import type { Labels } from "@/lib/labels";
import { fmtDate, fmtTime } from "@/lib/ui";

const FULL: Record<string, string> = { instagram: "Instagram", facebook: "Facebook", youtube: "YouTube", linkedin: "LinkedIn" };
import type { MediaRow } from "@/lib/types";
import { MediaViewer } from "./MediaManager";

export interface ReviewData {
  isCollab: boolean; date: string; time: string; placement: string | null; mix: string | null; goal: string | null;
  hook: string; cta: string; notes: string; tags: string[]; requiredTags: string[]; collabs: string[]; owner: string;
  hashtagSetName: string | null; hashtags: string[]; hashtagsRequired: boolean;
  platforms: { id: string; platform: string; format: string | null; caption: string; yt_title: string }[];
}

type Group = { label: string; failures: CheckFailure[]; hidden?: boolean; neutral?: boolean };

/** Group the SOP 02 failures so the reviewer sees a short checklist, not a pile of sentences. */
function groups(failures: CheckFailure[], d: ReviewData): Group[] {
  const by = (pred: (f: CheckFailure) => boolean) => failures.filter(pred);
  const isHookCta = (f: CheckFailure) => f.code === "placeholder" && f.message.includes("hook or CTA");
  return [
    { label: "A caption for every platform", failures: by((f) => ["no_platform", "caption", "yt_title"].includes(f.code) || (f.code === "placeholder" && !isHookCta(f))) },
    { label: "Hook and call to action filled in", failures: by(isHookCta) },
    { label: d.requiredTags.length ? `Team tags (optional): ${d.requiredTags.filter((t) => !d.tags.includes(t)).length ? "some not added" : "all added"}` : "Team tags (optional): none set up", failures: [], neutral: true },
    { label: "Hashtags added", failures: by((f) => f.code === "hashtags"), hidden: !d.hashtagsRequired },
    { label: "Media in the right shape, with a cover where needed", failures: by((f) => ["media", "media_shape", "cover"].includes(f.code)) },
    { label: "Collaborator set", failures: by((f) => f.code === "collab"), hidden: !d.isCollab },
  ];
}

export function ReviewPanel({ data, files, urlOf, failures, labels }: { data: ReviewData; files: MediaRow[]; urlOf: (m: MediaRow) => string | null; failures: CheckFailure[]; labels: Labels }) {
  const gs = groups(failures, data).filter((g) => !g.hidden);
  const missingTags = data.requiredTags.filter((t) => !data.tags.includes(t));
  return (
    <div className="space-y-6">
      <section>
        <h3 className="label">Media</h3>
        <MediaViewer files={files} urlOf={urlOf} />
      </section>

      <section className="flex flex-wrap gap-2 text-sm">
        <Chip>{fmtDate(data.date, { weekday: "long", month: "long", day: "numeric" })}</Chip>
        <Chip>{data.time ? fmtTime(`${data.time}:00`) : "No time set"} Central</Chip>
        {data.placement && <Chip>{labels.placement[data.placement as keyof Labels["placement"]] ?? data.placement}</Chip>}
        {data.mix && <Chip>{labels.mix[data.mix as keyof Labels["mix"]] ?? data.mix}</Chip>}
        {data.goal && <Chip>{labels.goal[data.goal as keyof Labels["goal"]] ?? data.goal}</Chip>}
        {data.owner && <Chip>Owner: {data.owner}</Chip>}
      </section>

      <section>
        <h3 className="label">Captions</h3>
        <div className="space-y-2.5">
          {data.platforms.length === 0 && <p className="text-sm text-hot font-semibold">No platform picked yet.</p>}
          {data.platforms.map((p) => (
            <article key={p.id} className="rounded-2xl border border-line bg-surface p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-accent">{FULL[p.platform] ?? p.platform}{p.format ? ` · ${p.format}` : ""}</p>
              {p.platform === "youtube" && <p className="mt-1.5 font-semibold">{p.yt_title || <span className="text-hot">No title</span>}</p>}
              {p.caption ? <p className="mt-1.5 whitespace-pre-wrap text-[15px] leading-relaxed">{p.caption}</p> : <p className="mt-1.5 text-sm font-semibold text-hot">No caption yet.</p>}
            </article>
          ))}
        </div>
      </section>

      {(data.hook || data.cta) && (
        <section className="grid gap-2.5 sm:grid-cols-2">
          {data.hook && <div className="rounded-2xl border border-line bg-surface p-4"><h3 className="label">Hook</h3><p className="whitespace-pre-wrap text-sm">{data.hook}</p></div>}
          {data.cta && <div className="rounded-2xl border border-line bg-surface p-4"><h3 className="label">Call to action</h3><p className="whitespace-pre-wrap text-sm">{data.cta}</p></div>}
        </section>
      )}

      <section className="space-y-3">
        <div>
          <h3 className="label">Tags</h3>
          <div className="flex flex-wrap gap-1.5">
            {data.tags.map((t) => <Chip key={t}>{t}</Chip>)}
            {missingTags.map((t) => <span key={t} className="rounded-full border border-dashed border-line px-3 py-1 text-[13px] font-semibold text-muted">{t} not added</span>)}
            {data.tags.length === 0 && missingTags.length === 0 && <span className="text-sm text-muted">No tags.</span>}
          </div>
        </div>
        {data.collabs.length > 0 && <div><h3 className="label">Collaborators</h3><div className="flex flex-wrap gap-1.5">{data.collabs.map((t) => <Chip key={t}>{t}</Chip>)}</div></div>}
        <div>
          <h3 className="label">Hashtags{data.hashtagSetName ? ` · ${data.hashtagSetName}` : ""}</h3>
          {data.hashtags.length ? <p className="text-sm text-accent">{data.hashtags.join(" ")}</p> : <p className="text-sm text-muted">{data.hashtagsRequired ? "No hashtag set chosen." : "No hashtag sets saved yet."}</p>}
        </div>
      </section>

      <section className={clsx("rounded-2xl border p-4", failures.length ? "border-hot/30 bg-hot-soft/50" : "border-[#b9dcbc] bg-[#eef7ee]")}>
        <h3 className="flex items-center gap-2 font-semibold">
          {failures.length ? <CircleAlert size={18} className="text-hot" /> : <CircleCheck size={18} className="text-[#216a2c]" />}
          SOP 02 pre-post check: {failures.length ? `${failures.length} to fix` : "all clear"}
        </h3>
        <ul className="mt-2.5 space-y-2">
          {gs.map((g) => (
            <li key={g.label} className="text-sm">
              <p className="flex items-start gap-2">
                {g.failures.length ? <CircleAlert size={16} className="mt-0.5 shrink-0 text-hot" /> : g.neutral ? <Minus size={16} className="mt-0.5 shrink-0 text-muted" /> : <Check size={16} className="mt-0.5 shrink-0 text-[#216a2c]" />}
                <span className={g.failures.length ? "font-semibold" : g.neutral ? "text-muted" : ""}>{g.label}</span>
              </p>
              {g.failures.length > 0 && <ul className="ml-6 mt-1 list-disc space-y-0.5 text-hot">{[...new Set(g.failures.map((f) => f.message))].map((m) => <li key={m}>{m}</li>)}</ul>}
            </li>
          ))}
        </ul>
      </section>

      {data.notes && <section><h3 className="label">Notes</h3><p className="whitespace-pre-wrap text-sm">{data.notes}</p></section>}
    </div>
  );
}

const Chip = ({ children }: { children: React.ReactNode }) => <span className="rounded-full border border-line bg-surface px-3 py-1 text-[13px] font-medium">{children}</span>;
