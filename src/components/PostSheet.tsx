"use client";

import { useEffect, useMemo, useState, useTransition, Suspense } from "react";
import { closePost, usePostId } from "./OpenPost";
import * as Dialog from "@radix-ui/react-dialog";
import clsx from "clsx";
import { ArrowRight, Check, Lock, Paperclip, RotateCcw, TriangleAlert, X, ChevronDown } from "lucide-react";
import { attachMedia, resetPost, savePost, transition, signedUrl } from "@/lib/actions";
import { STATUS_ORDER, findPlaceholders, type Status } from "@/lib/scheduling";
import { createClient } from "@/lib/supabase/client";
import { STATUS_STYLE } from "@/lib/ui";
import { KIND_META, PLATFORM_LABEL, cycleKindsFrom, fmtDate, kindOfRows } from "@/lib/ui-client";
import type { CastRow, CycleRow, MediaRow, PlatformRow, PostRow } from "@/lib/types";
import { StatusBadge, btn, field } from "./ui";

interface Props {
  posts: PostRow[]; platforms: PlatformRow[]; media: MediaRow[]; cast: CastRow[]; cycles: CycleRow[];
  readOnly: boolean; standingTags: string[];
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

function Editor({ post, platforms, media, cast, cycles, readOnly }: Props & { post: PostRow; onClose: () => void }) {
  const kind = kindOfRows(post, cycleKindsFrom(cycles));
  const member = cast.find((c) => c.id === post.cast_member_id);
  const pls = useMemo(() => platforms.filter((p) => p.post_id === post.id), [platforms, post.id]);
  const files = media.filter((m) => m.post_id === post.id);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ tone: "ok" | "bad"; text: string; list?: string[] } | null>(null);

  const [f, setF] = useState({
    title: post.title, date: post.scheduled_date, time: post.scheduled_time?.slice(0, 5) ?? "", hook: post.hook ?? "", cta: post.cta ?? "",
    notes: post.notes ?? "", owner: post.owner_text ?? "", tags: post.tags.join(", "), collabs: post.collaborators.join(", "), live: post.live_url ?? "",
  });
  const [caps, setCaps] = useState<Record<string, { caption: string; yt_title: string }>>(
    Object.fromEntries(pls.map((p) => [p.id, { caption: p.caption ?? "", yt_title: p.yt_title ?? "" }])),
  );
  const [tab, setTab] = useState(pls[0]?.id ?? "");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

  const dirty = useMemo(() => JSON.stringify(f) !== JSON.stringify({
    title: post.title, date: post.scheduled_date, time: post.scheduled_time?.slice(0, 5) ?? "", hook: post.hook ?? "", cta: post.cta ?? "",
    notes: post.notes ?? "", owner: post.owner_text ?? "", tags: post.tags.join(", "), collabs: post.collaborators.join(", "), live: post.live_url ?? "",
  }) || pls.some((p) => (caps[p.id]?.caption ?? "") !== (p.caption ?? "") || (caps[p.id]?.yt_title ?? "") !== (p.yt_title ?? "")), [f, caps, post, pls]);

  const leftovers = [...findPlaceholders(f.hook), ...findPlaceholders(f.cta), ...Object.values(caps).flatMap((c) => findPlaceholders(c.caption))];
  const isTask = post.item_kind === "task";

  function save() {
    start(async () => {
      const r = await savePost(post.id, {
        title: f.title, scheduled_date: f.date, scheduled_time: f.time || null, hook: f.hook || null, cta: f.cta || null, notes: f.notes || null,
        owner_text: f.owner || null, tags: list(f.tags), collaborators: list(f.collabs), live_url: f.live || null,
        captions: Object.fromEntries(pls.map((p) => [p.id, { caption: caps[p.id].caption || null, ...(p.platform === "youtube" ? { yt_title: caps[p.id].yt_title || null } : {}) }])),
      });
      setMsg(r.ok ? { tone: "ok", text: r.error ?? "Saved." } : { tone: "bad", text: r.error ?? "Couldn't save." });
    });
  }

  function move(to: Status) {
    start(async () => {
      if (dirty) { const s = await savePost(post.id, { title: f.title }); if (!s.ok) return setMsg({ tone: "bad", text: s.error ?? "Couldn't save." }); }
      const r = await transition([post.id], isTask && to !== "Done" ? to : to);
      if (r.ok) setMsg({ tone: "ok", text: `Moved to ${to}.` });
      else setMsg({ tone: "bad", text: r.failures?.[0] ? "Not ready yet:" : r.error ?? "Couldn't move it.", list: r.failures?.flatMap((x) => x.messages) });
    });
  }

  async function upload(file: File, kindOf: "image" | "video" | "cover") {
    setMsg(null);
    const path = `${post.id}/${crypto.randomUUID().slice(0, 8)}-${file.name.replace(/[^\w.-]/g, "_")}`;
    const { error } = await createClient().storage.from("social_media").upload(path, file, { contentType: file.type });
    if (error) return setMsg({ tone: "bad", text: error.message });
    const r = await attachMedia(post.id, { path, kind: kindOf, mime: file.type });
    setMsg(r.ok ? { tone: "ok", text: "File added." } : { tone: "bad", text: r.error ?? "Couldn't attach." });
  }

  const next = isTask ? (post.status === "Done" ? undefined : { to: "Done" as Status, label: "Mark done" }) : NEXT[post.status];
  const back = isTask ? undefined : BACK[post.status];

  return (
    <>
      <header className="shrink-0 border-b border-line px-5 pb-3 pt-3 md:px-8 md:pt-6">
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-line md:hidden" />
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.1em]" style={{ color: KIND_META[kind].color }}>
              <span className="size-2 rounded-full" style={{ background: KIND_META[kind].color }} />
              {KIND_META[kind].label}{member ? ` · ${member.name}` : ""}
            </div>
            <Dialog.Title className="sr-only">{f.title}</Dialog.Title>
            <textarea value={f.title} rows={2} onChange={set("title")} disabled={readOnly} aria-label="Title"
              className="mt-1 w-full resize-none bg-transparent display text-[21px] font-semibold leading-snug focus:outline-none" />
          </div>
          <Dialog.Close className="grid size-10 place-items-center rounded-full hover:bg-black/5 shrink-0" aria-label="Close"><X size={20} /></Dialog.Close>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {readOnly ? <StatusBadge status={post.status} className="!px-4 !py-2 !text-sm" /> : (
            <label className="flex items-center gap-2.5">
              <span className="text-[11px] font-bold uppercase tracking-[.14em] text-muted">Status</span>
              <span className="relative inline-flex items-center">
                <select value={post.status} disabled={pending} onChange={(e) => move(e.target.value as Status)} aria-label="Change status"
                  style={{ background: (STATUS_STYLE[post.status] ?? STATUS_STYLE.Idea).bg, color: (STATUS_STYLE[post.status] ?? STATUS_STYLE.Idea).fg }}
                  className="h-11 min-w-44 cursor-pointer appearance-none rounded-full border-2 border-current pl-5 pr-11 text-[15px] font-extrabold shadow-sm transition hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60">
                  {(isTask ? STATUS_ORDER.filter((x) => ["Idea", "In progress", "Done"].includes(x)) : STATUS_ORDER).map((x) => <option key={x} value={x} style={{ background: "#fff", color: "#14121f" }}>{x}</option>)}
                </select>
                <ChevronDown size={18} strokeWidth={3} className="pointer-events-none absolute right-4" style={{ color: (STATUS_STYLE[post.status] ?? STATUS_STYLE.Idea).fg }} aria-hidden />
              </span>
            </label>
          )}
          {post.approved_by && <span className="text-xs text-muted">by {post.approved_by.split("@")[0]}</span>}
          {post.date_locked && <span className="inline-flex items-center gap-1 text-xs text-muted"><Lock size={12} /> Date locked</span>}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 pb-8 md:px-8 space-y-6">
        {msg && (
          <div role="status" className={clsx("rounded-xl px-4 py-3 text-sm", msg.tone === "ok" ? "bg-[#dcefdc] text-[#1e5b27]" : "bg-hot-soft text-hot")}>
            <p className="font-medium">{msg.text}</p>
            {msg.list && <ul className="mt-1.5 list-disc pl-5 space-y-0.5">{[...new Set(msg.list)].map((m) => <li key={m}>{m}</li>)}</ul>}
          </div>
        )}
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
            <button className={clsx(btn.small, "col-span-2 justify-self-start")} onClick={() => start(async () => { const r = await resetPost(post.id); setMsg(r.ok ? { tone: "ok", text: "Back on the template date." } : { tone: "bad", text: r.error ?? "" }); })}>
              <RotateCcw size={14} /> Reset to template date
            </button>
          )}
        </section>

        {!isTask && pls.length > 0 && (
          <section>
            <span className="label">Captions</span>
            <div role="tablist" className="flex gap-1.5 mb-2">
              {pls.map((p) => (
                <button key={p.id} role="tab" aria-selected={tab === p.id} onClick={() => setTab(p.id)}
                  className={clsx("h-9 rounded-full px-3.5 text-[13px] font-semibold border transition", tab === p.id ? "bg-ink text-white border-ink" : "bg-surface border-line text-muted")}>
                  {PLATFORM_LABEL[p.platform]}{p.format ? ` · ${p.format}` : ""}
                </button>
              ))}
            </div>
            {pls.map((p) => p.id === tab && (
              <div key={p.id} className="space-y-2">
                {p.platform === "youtube" && (
                  <input placeholder="YouTube title" value={caps[p.id].yt_title} disabled={readOnly}
                    onChange={(e) => setCaps((c) => ({ ...c, [p.id]: { ...c[p.id], yt_title: e.target.value } }))} className={field} />
                )}
                <textarea rows={6} placeholder={`Write the ${PLATFORM_LABEL[p.platform]} caption…`} value={caps[p.id].caption} disabled={readOnly}
                  onChange={(e) => setCaps((c) => ({ ...c, [p.id]: { ...c[p.id], caption: e.target.value } }))} className={field} />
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
            <ul className="space-y-1.5 mb-2">
              {files.map((m) => <FileRow key={m.id} m={m} />)}
              {files.length === 0 && <li className="text-sm text-muted">Nothing attached yet.</li>}
            </ul>
            {!readOnly && (
              <div className="flex flex-wrap gap-2">
                {(["video", "image", "cover"] as const).map((k) => (
                  <label key={k} className={clsx(btn.small, "cursor-pointer")}>
                    <Paperclip size={14} /> {k === "cover" ? "Cover image" : `Add ${k}`}
                    <input type="file" hidden accept={k === "video" ? "video/*" : "image/*"} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], k)} />
                  </label>
                ))}
              </div>
            )}
          </section>
        )}

        <section className="space-y-3">
          <label className="block"><span className="label">Owner</span><input value={f.owner} onChange={set("owner")} disabled={readOnly} className={field} /></label>
          {!isTask && <>
            <label className="block"><span className="label">Tags</span><input value={f.tags} onChange={set("tags")} placeholder="@reece, @justin, …" disabled={readOnly} className={field} /></label>
            <label className="block"><span className="label">Collaborators</span><input value={f.collabs} onChange={set("collabs")} disabled={readOnly} className={field} /></label>
            <label className="block"><span className="label">Live link</span><input value={f.live} onChange={set("live")} placeholder="Paste after posting" disabled={readOnly} className={field} /></label>
          </>}
          <label className="block"><span className="label">Notes</span><textarea rows={3} value={f.notes} onChange={set("notes")} disabled={readOnly} className={field} /></label>
        </section>

        {(post.source_footage || post.sop_ref) && (
          <section className="rounded-2xl bg-surface border border-line p-4 text-sm space-y-2">
            {post.source_footage && <p><span className="label !mb-0.5">Source footage</span>{post.source_footage}</p>}
            {post.sop_ref && <p><span className="label !mb-0.5">SOP</span>{post.sop_ref}</p>}
          </section>
        )}
        <p className="text-xs text-muted">{fmtDate(post.scheduled_date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p>
      </div>

      {!readOnly && (
        <footer className="shrink-0 border-t border-line bg-bg px-5 py-3 md:px-8 md:py-4 safe-bottom flex items-center gap-2">
          {back && <button disabled={pending} onClick={() => move(back.to)} className={btn.ghost}>{back.label}</button>}
          <button disabled={pending || !dirty} onClick={save} className={clsx(btn.ghost, "ml-auto")}>
            {dirty ? "Save" : <><Check size={16} /> Saved</>}
          </button>
          {next && (
            <button disabled={pending} onClick={() => move(next.to)} className={btn.primary}>
              {next.label} <ArrowRight size={16} />
            </button>
          )}
        </footer>
      )}
    </>
  );
}

function FileRow({ m }: { m: MediaRow }) {
  const [url, setUrl] = useState<string | null>(m.drive_url);
  useEffect(() => { if (m.storage_path) signedUrl(m.storage_path).then(setUrl); }, [m.storage_path]);
  return (
    <li className="flex items-center gap-2 rounded-xl bg-surface border border-line px-3 py-2 text-sm">
      <span className="rounded-md bg-surface2 px-1.5 py-0.5 text-[10px] font-bold uppercase text-muted">{m.kind}</span>
      {url ? <a href={url} target="_blank" rel="noreferrer" className="truncate text-accent underline underline-offset-2">{m.storage_path?.split("/").pop() ?? "Drive file"}</a> : <span className="truncate">{m.storage_path?.split("/").pop()}</span>}
    </li>
  );
}
