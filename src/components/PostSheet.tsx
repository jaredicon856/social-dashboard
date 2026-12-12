"use client";

import { useMemo, useState, useTransition, Suspense } from "react";
import { closePost, useOpenPost, usePostId } from "./OpenPost";
import * as Dialog from "@radix-ui/react-dialog";
import clsx from "clsx";
import { ArrowRight, Check, ChevronDown, Lock, RotateCcw, ThumbsDown, ThumbsUp, Trash2, TriangleAlert, X } from "lucide-react";
import { deletePosts, rejectPosts, resetPost, savePost, setPostPlatforms, transition, updateSetting } from "@/lib/actions";
import { STATUS_ORDER, findPlaceholders, type Platform, type Status } from "@/lib/scheduling";
import { runCheck } from "@/lib/check";
import { STATUS_STYLE } from "@/lib/ui";
import { PLATFORM_LABEL, cycleKindsFrom, fmtDate, kindOfRows } from "@/lib/ui-client";
import type { CastRow, CycleRow, HashtagSetRow, MediaRow, PlatformRow, PostRow } from "@/lib/types";
import { StatusBadge, btn, field } from "./ui";
import { ContentTypePicker } from "./ContentTypePicker";
import { useLabels, usePeople } from "./LabelsContext";
import { MediaManager, useSignedUrls } from "./MediaManager";
import { PostHistory } from "./PostHistory";
import { ReviewPanel, type ReviewData } from "./ReviewPanel";
import { SlackButton } from "./SlackButton";

interface Props {
  posts: PostRow[]; platforms: PlatformRow[]; media: MediaRow[]; cast: CastRow[]; cycles: CycleRow[];
  readOnly: boolean; standingTags: string[]; hashtagSets: HashtagSetRow[]; defaultHashtagSetId: string | null; me: string;
}

export function PostSheet(props: Props) {
  return (
    <Suspense fallback={null}>
      <Sheet {...props} />
    </Suspense>
  );
}

function Sheet(props: Props) {
  const id = usePostId();
  const post = id ? props.posts.find((p) => p.id === id) : undefined;
  const close = closePost;
  return (
    <Dialog.Root open={!!post} onOpenChange={(o) => !o && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/40 data-[state=open]:animate-[fade_.18s_ease-out] data-[state=closed]:animate-[fadeout_.16s_ease-in_forwards]" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="fixed z-50 bg-bg outline-none flex flex-col
            inset-x-0 bottom-0 h-[93dvh] rounded-t-[28px]
            md:inset-y-0 md:right-0 md:left-auto md:bottom-0 md:h-auto md:w-[min(720px,92vw)] xl:w-[min(800px,70vw)] md:rounded-none md:rounded-l-[28px] overflow-hidden
            data-[state=open]:animate-[rise_.24s_cubic-bezier(.2,.8,.2,1)] md:data-[state=open]:animate-[slide_.24s_cubic-bezier(.2,.8,.2,1)]
            data-[state=closed]:animate-[riseout_.18s_ease-in_forwards] md:data-[state=closed]:animate-[slideout_.18s_ease-in_forwards]"
        >
          {post ? <Editor key={post.id} post={post} {...props} onClose={close} /> : <Dialog.Title className="sr-only">Post</Dialog.Title>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const NEXT: Partial<Record<Status, { to: Status; label: string }>> = {
  Idea: { to: "In progress", label: "Start working" },
  "In progress": { to: "Ready for approval", label: "Submit for approval" },
  "Ready for approval": { to: "Approved", label: "Approve" },
  Approved: { to: "Scheduled", label: "Mark scheduled" },
  Scheduled: { to: "Live", label: "Mark live" },
  Live: { to: "Done", label: "Mark done" },
};
const BACK: Partial<Record<Status, { to: Status; label: string }>> = {
  "Ready for approval": { to: "In progress", label: "Send back" },
  Approved: { to: "Ready for approval", label: "Unapprove" },
};

const PLATFORMS: Platform[] = ["instagram", "facebook", "youtube", "linkedin"];
const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

type Cap = { caption: string; yt_title: string; yt_description: string; yt_playlist: string; yt_tags: string };
const capOf = (p: PlatformRow): Cap => ({ caption: p.caption ?? "", yt_title: p.yt_title ?? "", yt_description: p.yt_description ?? "", yt_playlist: p.yt_playlist ?? "", yt_tags: (p.yt_tags ?? []).join(", ") });
const formOf = (post: PostRow) => ({
  title: post.title, date: post.scheduled_date, time: post.scheduled_time?.slice(0, 5) ?? "", hook: post.hook ?? "", cta: post.cta ?? "",
  notes: post.notes ?? "", owner: post.owner_text ?? "", tags: post.tags.join(", "), collabs: post.collaborators.join(", "), live: post.live_url ?? "",
  mix: post.mix ?? "", goal: post.goal ?? "", placement: post.base_placement ?? "", postType: post.post_type ?? "", phase: post.phase ?? "",
  hashtagSet: post.hashtag_set_id ?? "", manual: post.manual_post,
});

type Tab = "review" | "edit" | "history";

function Editor({ post, posts, platforms, media, cast, cycles, readOnly, standingTags, hashtagSets, defaultHashtagSetId }: Props & { post: PostRow; onClose: () => void }) {
  const labels = useLabels();
  const nameOf = usePeople();
  const open = useOpenPost();
  const kind = kindOfRows(post, cycleKindsFrom(cycles));
  const member = cast.find((c) => c.id === post.cast_member_id);
  const pls = useMemo(() => platforms.filter((p) => p.post_id === post.id).sort((a, b) => PLATFORMS.indexOf(a.platform) - PLATFORMS.indexOf(b.platform)), [platforms, post.id]);
  const files = useMemo(() => media.filter((m) => m.post_id === post.id), [media, post.id]);
  const urlOf = useSignedUrls(files);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ tone: "ok" | "bad"; text: string; list?: string[] } | null>(null);
  const isTask = post.item_kind === "task";
  const [tab, setTab] = useState<Tab>(!isTask && post.status === "Ready for approval" ? "review" : "edit");
  const [rejecting, setRejecting] = useState(false);
  // Right after a status change the main button swaps (Approve becomes Mark scheduled). Hold it briefly so a double-click cannot hit both.
  const [lock, setLock] = useState(false);
  const [reason, setReason] = useState("");

  const [f, setF] = useState(formOf(post));
  const [caps, setCaps] = useState<Record<string, Cap>>(Object.fromEntries(pls.map((p) => [p.id, capOf(p)])));
  const [tabCap, setTabCap] = useState(pls[0]?.id ?? "");
  const cap = (p: PlatformRow): Cap => caps[p.id] ?? capOf(p);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  const dirty = useMemo(
    () => JSON.stringify(f) !== JSON.stringify(formOf(post)) || pls.some((p) => JSON.stringify(cap(p)) !== JSON.stringify(capOf(p))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [f, caps, post, pls],
  );

  const tagList = list(f.tags);
  const liveCheck = useMemo(() => runCheck({
    post: { tags: tagList, hook: f.hook || null, cta: f.cta || null, collaborators: list(f.collabs), hashtag_set_id: f.hashtagSet || null },
    platforms: pls.map((p) => ({ platform: p.platform, format: p.format, caption: cap(p).caption, yt_title: cap(p).yt_title })),
    media: files, standingTags, hashtagSets, defaultSetId: defaultHashtagSetId,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [f, caps, pls, files, standingTags, hashtagSets, defaultHashtagSetId]);

  const leftovers = [...findPlaceholders(f.hook), ...findPlaceholders(f.cta), ...pls.flatMap((p) => findPlaceholders(cap(p).caption))];
  const chosenSet = hashtagSets.find((s) => s.id === (f.hashtagSet || defaultHashtagSetId));

  const patch = () => ({
    title: f.title, scheduled_date: f.date, scheduled_time: f.time || null, hook: f.hook || null, cta: f.cta || null, notes: f.notes || null,
    owner_text: f.owner || null, tags: tagList, collaborators: list(f.collabs), live_url: f.live || null,
    ...(isTask ? {} : {
      mix: f.mix || null, goal: f.goal || null, placement: (f.placement || null) as "Feed" | "Story" | "Reshare" | null, post_type: f.postType || null,
      phase: f.phase || null, hashtag_set_id: f.hashtagSet || null, manual_post: f.manual,
    }),
    captions: Object.fromEntries(pls.map((p) => [p.id, {
      caption: cap(p).caption || null,
      ...(p.platform === "youtube" ? { yt_title: cap(p).yt_title || null, yt_description: cap(p).yt_description || null, yt_playlist: cap(p).yt_playlist || null, yt_tags: list(cap(p).yt_tags) } : {}),
    }])),
  });

  const say = (tone: "ok" | "bad", text: string, items?: string[]) => setMsg({ tone, text, list: items });

  /** Tags typed here join the shared list in Settings, so the next post offers them as one-click chips. */
  function saveStandingTags(add: string[]) {
    start(async () => {
      const next = [...new Set([...standingTags, ...add])];
      const r = await updateSetting("standing_tags", next);
      say(r.ok ? "ok" : "bad", r.ok ? `Saved ${add.join(", ")} to the tag list.` : r.error ?? "Couldn't save the tag.");
    });
  }

  const [askDelete, setAskDelete] = useState(false);
  function remove() {
    start(async () => {
      const r = await deletePosts([post.id]);
      if (r.ok) closePost(); else { setAskDelete(false); say("bad", r.error ?? "Couldn't delete."); }
    });
  }

  function save() {
    start(async () => {
      const r = await savePost(post.id, patch());
      say(r.ok ? "ok" : "bad", r.ok ? r.error ?? "Saved." : r.error ?? "Couldn't save.");
    });
  }

  /** Where to go after approving or rejecting: the next post waiting for a reviewer. */
  const nextWaiting = useMemo(() => {
    const key = (p: PostRow) => `${p.scheduled_date} ${p.scheduled_time ?? ""}`;
    const others = posts.filter((p) => p.status === "Ready for approval" && p.item_kind === "post" && p.id !== post.id).sort((a, b) => key(a).localeCompare(key(b)));
    return (others.find((p) => key(p) > key(post)) ?? others[0])?.id ?? null;
  }, [posts, post]);

  function move(to: Status, then?: "next") {
    start(async () => {
      if (dirty) { const s = await savePost(post.id, patch()); if (!s.ok) return say("bad", s.error ?? "Couldn't save."); }
      const r = await transition([post.id], to);
      if (r.ok) {
        say("ok", `Moved to ${to}.`);
        setLock(true); setTimeout(() => setLock(false), 900);
        if (then === "next" && nextWaiting) open(nextWaiting);
      } else say("bad", r.failures?.[0] ? "Not ready yet:" : r.error ?? "Couldn't move it.", r.failures?.flatMap((x) => x.messages));
    });
  }

  function reject() {
    start(async () => {
      const r = await rejectPosts([post.id], reason);
      if (!r.ok) return say("bad", r.error ?? "Couldn't reject it.");
      setRejecting(false); setReason("");
      if (nextWaiting) open(nextWaiting); else say("ok", "Sent back with your note.");
    });
  }

  function togglePlatform(p: Platform) {
    const has = pls.some((x) => x.platform === p);
    const row = pls.find((x) => x.platform === p);
    if (has && row && (cap(row).caption || cap(row).yt_title) && !window.confirm(`Remove ${PLATFORM_LABEL[p]}? Its caption is deleted too.`)) return;
    const next = has ? pls.filter((x) => x.platform !== p).map((x) => x.platform) : [...pls.map((x) => x.platform), p];
    start(async () => {
      const r = await setPostPlatforms(post.id, next);
      if (!r.ok) say("bad", r.error ?? "Couldn't change platforms.");
    });
  }

  const next = isTask ? (post.status === "Done" ? undefined : { to: "Done" as Status, label: "Mark done" }) : NEXT[post.status];
  const back = isTask ? undefined : BACK[post.status];
  const review: ReviewData = {
    isCollab: list(f.collabs).length > 0, date: f.date, time: f.time, placement: f.placement || null, mix: f.mix || null, goal: f.goal || null,
    hook: f.hook, cta: f.cta, notes: f.notes, tags: tagList, requiredTags: standingTags, collabs: list(f.collabs), owner: f.owner,
    hashtagSetName: chosenSet?.name ?? null, hashtags: chosenSet?.tags ?? [], hashtagsRequired: hashtagSets.length > 0,
    platforms: pls.map((p) => ({ id: p.id, platform: p.platform, format: p.format, caption: cap(p).caption, yt_title: cap(p).yt_title })),
  };
  const canReview = post.status === "Ready for approval" || post.status === "Approved";
  const km = labels.kinds[kind];
  const sc = STATUS_STYLE[post.status] ?? STATUS_STYLE.Idea;

  return (
    <>
      <header className="shrink-0 border-b border-line px-5 pb-3 pt-3 md:px-8 md:pt-6">
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-line md:hidden" />
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.1em]" style={{ color: km.color }}>
              <span className="size-2 rounded-full" style={{ background: km.color }} />
              {km.label}{member ? ` · ${member.name}` : ""}
            </div>
            <Dialog.Title className="sr-only">{f.title}</Dialog.Title>
            <textarea value={f.title} rows={1} onChange={set("title")} disabled={readOnly} aria-label="Title"
              className="mt-1 w-full resize-none bg-transparent display text-[21px] font-semibold leading-snug [field-sizing:content] focus:outline-none" />
          </div>
          <Dialog.Close className="grid size-10 place-items-center rounded-full hover:bg-black/5 shrink-0" aria-label="Close"><X size={20} /></Dialog.Close>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {readOnly ? <StatusBadge status={post.status} className="!px-4 !py-2 !text-sm" /> : (
            <label className="flex items-center gap-2.5">
              <span className="text-[11px] font-bold uppercase tracking-[.14em] text-muted">Status</span>
              <span className="relative inline-flex items-center">
                <select value={post.status} disabled={pending} onChange={(e) => move(e.target.value as Status)} aria-label="Change status"
                  style={{ background: sc.bg, color: sc.fg }}
                  className="h-11 min-w-44 cursor-pointer appearance-none rounded-full border-2 border-current pl-5 pr-11 text-[15px] font-extrabold shadow-sm transition hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60">
                  {(isTask ? STATUS_ORDER.filter((x) => ["Idea", "In progress", "Done"].includes(x)) : STATUS_ORDER).map((x) => <option key={x} value={x} style={{ background: "#fff", color: "#14121f" }}>{x}</option>)}
                </select>
                <ChevronDown size={18} strokeWidth={3} className="pointer-events-none absolute right-4" style={{ color: sc.fg }} aria-hidden />
              </span>
            </label>
          )}
          {post.approved_by && <span className="text-xs text-muted">approved by {nameOf(post.approved_by)}</span>}
          {post.date_locked && <span className="inline-flex items-center gap-1 text-xs text-muted"><Lock size={12} /> Date locked</span>}
        </div>
        <div role="tablist" aria-label="Post view" className="mt-3 flex gap-1 rounded-xl bg-surface2 p-1">
          {([!isTask && ["review", "Review"], ["edit", "Edit"], ["history", "History"]] as const).filter(Boolean).map((t) => {
            const [k, label] = t as [Tab, string];
            return (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setMsg(null); }}
                className={clsx("h-9 flex-1 rounded-lg text-[13px] font-bold transition", tab === k ? "bg-surface shadow-sm text-ink" : "text-muted hover:text-ink")}>
                {label}{k === "review" && post.status === "Ready for approval" && <span className="ml-1.5 inline-block size-2 rounded-full bg-sun align-middle" aria-hidden />}
              </button>
            );
          })}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 pb-8 md:px-8 space-y-6">
        {post.rejection_reason && !isTask && post.status !== "Approved" && post.status !== "Ready for approval" && (
          <div className="rounded-xl border border-hot/30 bg-hot-soft px-4 py-3 text-sm text-hot">
            <p className="font-bold">Sent back{post.rejected_by ? ` by ${nameOf(post.rejected_by)}` : ""}</p>
            <p className="mt-0.5 whitespace-pre-wrap">{post.rejection_reason}</p>
          </div>
        )}

        {tab === "review" && !isTask && <ReviewPanel data={review} files={files} urlOf={urlOf} failures={liveCheck.failures} labels={labels} />}
        {tab === "history" && <PostHistory postId={post.id} version={`${post.status}|${post.updated_at ?? ""}|${files.length}`} />}

        {tab === "edit" && (<>
          {leftovers.length > 0 && !isTask && (
            <div className="flex gap-2.5 rounded-xl bg-sun-soft px-4 py-3 text-sm text-[#7a5200]">
              <TriangleAlert size={18} className="shrink-0 mt-0.5" />
              <p>Fill in {[...new Set(leftovers)].join(", ")} before this can go for approval.</p>
            </div>
          )}

          <section className="grid grid-cols-2 gap-3">
            <label className="block"><span className="label">Date</span>
              <input type="date" value={f.date} onChange={set("date")} disabled={readOnly} className={field} /></label>
            {!isTask && <label className="block"><span className="label">Time (Central)</span>
              <input type="time" value={f.time} onChange={set("time")} disabled={readOnly} className={field} /></label>}
            {post.date_locked && post.template_step_id && !readOnly && (
              <button className={clsx(btn.small, "col-span-2 justify-self-start")} onClick={() => start(async () => { const r = await resetPost(post.id); say(r.ok ? "ok" : "bad", r.ok ? "Back on the template date." : r.error ?? ""); })}>
                <RotateCcw size={14} /> Reset to template date
              </button>
            )}
          </section>

          {!isTask && (
            <section>
              <span className="label">Platforms</span>
              <div className="flex flex-wrap gap-1.5">
                {PLATFORMS.map((p) => {
                  const on = pls.some((x) => x.platform === p);
                  return (
                    <button key={p} type="button" aria-pressed={on} disabled={readOnly || pending} onClick={() => togglePlatform(p)}
                      className={clsx("h-9 rounded-full border px-3.5 text-[13px] font-semibold transition", on ? "border-accent bg-accent text-white" : "border-line bg-surface text-muted")}>
                      {on && <Check size={13} className="mr-1 inline" />}{p === "linkedin" ? "LinkedIn" : p === "youtube" ? "YouTube" : p[0].toUpperCase() + p.slice(1)}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {!isTask && pls.length > 0 && (
            <section>
              <span className="label">Captions</span>
              <div role="tablist" className="flex gap-1.5 mb-2 overflow-x-auto">
                {pls.map((p) => (
                  <button key={p.id} role="tab" aria-selected={(tabCap || pls[0].id) === p.id} onClick={() => setTabCap(p.id)}
                    className={clsx("h-9 shrink-0 rounded-full px-3.5 text-[13px] font-semibold border transition", (tabCap || pls[0].id) === p.id ? "bg-ink text-white border-ink" : "bg-surface border-line text-muted")}>
                    {PLATFORM_LABEL[p.platform]}{p.format ? ` · ${p.format}` : ""}
                  </button>
                ))}
              </div>
              {pls.filter((p) => p.id === (tabCap || pls[0].id)).map((p) => (
                <div key={p.id} className="space-y-2">
                  {p.platform === "youtube" && (
                    <input placeholder="YouTube title" value={cap(p).yt_title} disabled={readOnly}
                      onChange={(e) => setCaps((c) => ({ ...c, [p.id]: { ...cap(p), yt_title: e.target.value } }))} className={field} />
                  )}
                  <textarea rows={6} placeholder={`Write the ${PLATFORM_LABEL[p.platform]} caption…`} value={cap(p).caption} disabled={readOnly}
                    onChange={(e) => setCaps((c) => ({ ...c, [p.id]: { ...cap(p), caption: e.target.value } }))} className={field} />
                  {p.platform === "youtube" && (<>
                    <textarea rows={3} placeholder="YouTube description" value={cap(p).yt_description} disabled={readOnly}
                      onChange={(e) => setCaps((c) => ({ ...c, [p.id]: { ...cap(p), yt_description: e.target.value } }))} className={field} />
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input placeholder="Playlist" value={cap(p).yt_playlist} disabled={readOnly}
                        onChange={(e) => setCaps((c) => ({ ...c, [p.id]: { ...cap(p), yt_playlist: e.target.value } }))} className={field} />
                      <input placeholder="Tags, separated by commas" value={cap(p).yt_tags} disabled={readOnly}
                        onChange={(e) => setCaps((c) => ({ ...c, [p.id]: { ...cap(p), yt_tags: e.target.value } }))} className={field} />
                    </div>
                  </>)}
                </div>
              ))}
            </section>
          )}

          {!isTask && (
            <section className="space-y-3">
              <label className="block"><span className="label">Hook</span><textarea rows={2} value={f.hook} onChange={set("hook")} disabled={readOnly} className={field} /></label>
              <label className="block"><span className="label">Call to action</span><textarea rows={2} value={f.cta} onChange={set("cta")} disabled={readOnly} className={field} /></label>
            </section>
          )}

          {!isTask && (
            <section>
              <span className="label">Media</span>
              <MediaManager postId={post.id} files={files} urlOf={urlOf} readOnly={readOnly} say={(t, x) => say(t, x)} />
            </section>
          )}

          {!isTask && (
            <section className="grid grid-cols-2 gap-3">
              <label className="block"><span className="label">Content type</span>
                <select value={f.mix} onChange={set("mix")} disabled={readOnly} className={field}>
                  <option value="">None</option>
                  {Object.entries(labels.mix).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select></label>
              <label className="block"><span className="label">Goal</span>
                <select value={f.goal} onChange={set("goal")} disabled={readOnly} className={field}>
                  <option value="">None</option>
                  {Object.entries(labels.goal).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select></label>
              <label className="block"><span className="label">Placement</span>
                <select value={f.placement} onChange={set("placement")} disabled={readOnly} className={field}>
                  {Object.entries(labels.placement).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select></label>
              <label className="block"><span className="label">Post type</span>
                <ContentTypePicker value={f.postType} onChange={(v) => setF((x) => ({ ...x, postType: v }))} disabled={readOnly} readOnly={readOnly} /></label>
            </section>
          )}

          <section className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block"><span className="label">Owner</span><input value={f.owner} onChange={set("owner")} disabled={readOnly} className={field} /></label>
              <label className="block"><span className="label">Phase</span>
                <select value={f.phase} onChange={set("phase")} disabled={readOnly} className={field}>
                  <option value="">None</option>
                  {f.phase && !labels.phases.some((p) => p.name === f.phase) && <option value={f.phase}>{f.phase}</option>}
                  {labels.phases.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
                </select></label>
            </div>
            {!isTask && <>
              <label className="block"><span className="label">Tags</span><input value={f.tags} onChange={set("tags")} placeholder="@reece, @justin, …" disabled={readOnly} className={field} /></label>
              {!readOnly && tagList.some((t) => !standingTags.includes(t)) && (
                <div className="flex flex-wrap items-center gap-1.5 -mt-1">
                  <span className="text-xs text-muted">Save to the tag list:</span>
                  {tagList.filter((t) => !standingTags.includes(t)).map((t) => (
                    <button key={t} type="button" disabled={pending} onClick={() => saveStandingTags([t])} className="rounded-full border border-dashed border-accent bg-surface px-2.5 py-1 text-xs font-semibold text-accent hover:bg-accent-soft">+ Save {t}</button>
                  ))}
                </div>
              )}
              {!readOnly && standingTags.some((t) => !tagList.includes(t)) && (
                <div className="flex flex-wrap items-center gap-1.5 -mt-1">
                  <span className="text-xs text-muted">Add:</span>
                  {standingTags.filter((t) => !tagList.includes(t)).map((t) => (
                    <button key={t} type="button" onClick={() => setF((s) => ({ ...s, tags: [...list(s.tags), t].join(", ") }))} className="rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-semibold hover:border-accent hover:text-accent">+ {t}</button>
                  ))}
                  <button type="button" onClick={() => setF((s) => ({ ...s, tags: [...new Set([...list(s.tags), ...standingTags])].join(", ") }))} className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-bold text-accent">Add all</button>
                </div>
              )}
              <label className="block"><span className="label">Collaborators</span><input value={f.collabs} onChange={set("collabs")} disabled={readOnly} className={field} /></label>
              <label className="block"><span className="label">Hashtag set</span>
                <select value={f.hashtagSet} onChange={set("hashtagSet")} disabled={readOnly} className={field}>
                  <option value="">{hashtagSets.length ? (defaultHashtagSetId ? "Use the default set" : "Pick a set") : "No sets yet (add them in Settings)"}</option>
                  {hashtagSets.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                {chosenSet && <span className="mt-1 block text-xs text-muted">{chosenSet.tags.join(" ")}</span>}</label>
              <label className="block"><span className="label">Live link</span><input value={f.live} onChange={set("live")} placeholder="Paste after posting" disabled={readOnly} className={field} /></label>
              <label className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm">
                <input type="checkbox" checked={f.manual} onChange={(e) => setF((s) => ({ ...s, manual: e.target.checked }))} disabled={readOnly} className="size-5 accent-[var(--accent)]" />
                Post manually (the team posts it and pastes the live link)
              </label>
            </>}
            <label className="block"><span className="label">Notes</span><textarea rows={3} value={f.notes} onChange={set("notes")} disabled={readOnly} className={field} /></label>
            {!readOnly && (
              <div className="border-t border-line pt-4">
                {askDelete ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm">Delete this {isTask ? "task" : "post"} and its files for good?</span>
                    <button type="button" disabled={pending} onClick={remove} className="h-10 rounded-xl bg-hot px-4 text-sm font-bold text-white">Delete</button>
                    <button type="button" onClick={() => setAskDelete(false)} className={btn.small}>Keep</button>
                  </div>
                ) : <button type="button" onClick={() => setAskDelete(true)} className="inline-flex h-10 items-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold text-hot hover:bg-hot/10"><Trash2 size={15} /> Delete {isTask ? "task" : "post"}</button>}
              </div>
            )}
          </section>

          {(post.source_footage || post.sop_ref) && (
            <section className="rounded-2xl bg-surface border border-line p-4 text-sm space-y-2">
              {post.source_footage && <p><span className="label !mb-0.5">Source footage</span>{post.source_footage}</p>}
              {post.sop_ref && <p><span className="label !mb-0.5">SOP</span>{post.sop_ref}</p>}
            </section>
          )}
          <p className="text-xs text-muted">{fmtDate(post.scheduled_date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p>
        </>)}
      </div>

      {msg && (
        <div role="status" className={clsx("shrink-0 flex items-start gap-3 border-t px-5 py-2.5 text-sm md:px-8", msg.tone === "ok" ? "border-[#b9dcbc] bg-[#dcefdc] text-[#1e5b27]" : "border-hot/30 bg-hot-soft text-hot")}>
          <div className="min-w-0 flex-1 max-h-32 overflow-y-auto">
            <p className="font-medium">{msg.text}</p>
            {msg.list && <ul className="mt-1 list-disc pl-5 space-y-0.5">{[...new Set(msg.list)].map((m) => <li key={m}>{m}</li>)}</ul>}
          </div>
          <button type="button" onClick={() => setMsg(null)} aria-label="Dismiss" className="grid size-6 shrink-0 place-items-center rounded-full hover:bg-black/10"><X size={14} /></button>
        </div>
      )}

      {!readOnly && tab === "review" && !isTask && canReview ? (
        <footer className="shrink-0 border-t border-line bg-bg px-5 py-3 md:px-8 md:py-4 safe-bottom space-y-2.5">
          {rejecting && (
            <div className="space-y-2">
              <label className="block"><span className="label">Why is it going back? (required)</span>
                <textarea autoFocus rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Say what to fix, so the planner can act on it." className={field} /></label>
              <div className="flex gap-2">
                <button disabled={pending || !reason.trim()} onClick={reject} className={clsx(btn.primary, "!bg-hot flex-1")}><ThumbsDown size={16} /> Send back{nextWaiting ? " and open next" : ""}</button>
                <button disabled={pending} onClick={() => setRejecting(false)} className={btn.ghost}>Cancel</button>
              </div>
            </div>
          )}
          {!rejecting && (
            <div className="flex items-center gap-2">
              <button disabled={pending} onClick={() => setRejecting(true)} className={clsx(btn.ghost, "!text-hot !border-hot/40")}><ThumbsDown size={16} /> Reject</button>
              {post.status === "Ready for approval" ? (
                <button disabled={pending || lock || !liveCheck.ok} onClick={() => move("Approved", "next")} className={clsx(btn.primary, "ml-auto !bg-[#216a2c] flex-1 md:flex-none md:min-w-52")}>
                  <ThumbsUp size={16} /> Approve{nextWaiting ? " and open next" : ""}
                </button>
              ) : (
                <>
                  {post.manual_post && <span className="ml-auto"><SlackButton postId={post.id} say={say} /></span>}
                  <button disabled={pending || lock} onClick={() => move("Scheduled")} className={btn.primary}>Mark scheduled <ArrowRight size={16} /></button>
                </>
              )}
            </div>
          )}
          {post.status === "Ready for approval" && !liveCheck.ok && !rejecting && <p className="text-xs text-hot">Approve is off until the check passes. Fix the items in Edit, or reject it with a note.</p>}
        </footer>
      ) : !readOnly && tab !== "history" ? (
        <footer className="shrink-0 border-t border-line bg-bg px-5 py-3 md:px-8 md:py-4 safe-bottom flex items-center gap-2">
          {back && <button disabled={pending} onClick={() => move(back.to)} className={btn.ghost}>{back.label}</button>}
          {post.manual_post && !isTask && ["Approved", "Scheduled"].includes(post.status) && <span className="ml-auto"><SlackButton postId={post.id} say={say} /></span>}
          <button disabled={pending || !dirty} onClick={save} className={clsx(btn.ghost, !(post.manual_post && !isTask && ["Approved", "Scheduled"].includes(post.status)) && "ml-auto")}>
            {dirty ? "Save" : <><Check size={16} /> Saved</>}
          </button>
          {next && (
            <button disabled={pending || lock} onClick={() => move(next.to)} className={btn.primary}>
              {next.label} <ArrowRight size={16} />
            </button>
          )}
        </footer>
      ) : null}
    </>
  );
}
