"use client";

import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import clsx from "clsx";
import { ExternalLink, Film, ImagePlus, Link2, Loader2, Play, Trash2, UploadCloud, X } from "lucide-react";
import { attachMedia, removeMedia, signedUrl } from "@/lib/actions";
import { createClient } from "@/lib/supabase/client";
import type { MediaRow } from "@/lib/types";
import { btn, field } from "./ui";

/** Signed links for every stored file, fetched once and kept while the panel is open. */
export function useSignedUrls(files: MediaRow[]) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    files.filter((m) => m.storage_path && !urls[m.id]).forEach((m) => {
      signedUrl(m.storage_path as string).then((u) => { if (live && u) setUrls((s) => ({ ...s, [m.id]: u })); });
    });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files.map((m) => m.id).join(",")]);
  return (m: MediaRow) => (m.storage_path ? urls[m.id] ?? null : m.drive_url);
}

const isVideo = (m: MediaRow) => m.kind === "video" || (m.mime ?? "").startsWith("video/");
const isImage = (m: MediaRow) => m.kind === "image" || m.kind === "cover" || (m.mime ?? "").startsWith("image/");
const linkLabel = (u: string) => {
  try { const h = new URL(u).hostname.replace(/^www\./, ""); return h.includes("drive.google") ? "Open in Drive" : `Open link (${h})`; } catch { return "Open link"; }
};
const nameOf = (m: MediaRow) => m.storage_path?.split("/").pop()?.replace(/^[a-f0-9]{8}-/, "") ?? "Link";

/** One file: a thumbnail for images, a player for videos, a link card for Drive. */
export function MediaTile({ m, url, onRemove, large }: { m: MediaRow; url: string | null; onRemove?: () => void; large?: boolean }) {
  const [zoom, setZoom] = useState(false);
  const badge = m.kind === "cover" ? "Cover" : m.kind === "video" ? "Video" : m.kind === "image" ? "Image" : "File";
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-line bg-surface">
      {url && isVideo(m) && m.storage_path ? (
        <video src={url} controls playsInline preload="metadata" className={clsx("w-full bg-black object-contain", large ? "max-h-[60vh]" : "aspect-video")} />
      ) : url && isImage(m) && m.storage_path ? (
        <button type="button" onClick={() => setZoom(true)} className={clsx("block w-full bg-surface2", large ? "" : "aspect-video")} aria-label={`Enlarge ${nameOf(m)}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={nameOf(m)} className={clsx("w-full object-contain", large ? "max-h-[60vh]" : "h-full object-cover")} />
        </button>
      ) : m.drive_url ? (
        <a href={m.drive_url} target="_blank" rel="noreferrer" className={clsx("flex flex-col items-center justify-center gap-1.5 bg-surface2 px-3 text-center text-sm font-semibold text-accent", large ? "h-40" : "aspect-video")}>
          {isVideo(m) ? <Film size={26} /> : <ExternalLink size={24} />}
          <span className="line-clamp-2 break-all text-xs font-medium">{linkLabel(m.drive_url)}</span>
        </a>
      ) : (
        <div className={clsx("grid place-items-center bg-surface2 text-muted", large ? "h-40" : "aspect-video")}><Loader2 className="animate-spin" size={22} /></div>
      )}
      <div className="flex items-center gap-2 px-2.5 py-2">
        <span className="rounded-md bg-surface2 px-1.5 py-0.5 text-[10px] font-bold uppercase text-muted">{badge}</span>
        <span className="min-w-0 flex-1 truncate text-xs text-muted">{nameOf(m)}</span>
        {onRemove && <RemoveButton onConfirm={onRemove} />}
      </div>
      {zoom && url && (
        <Dialog.Root open onOpenChange={setZoom}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/80" />
            <Dialog.Content aria-describedby={undefined} className="fixed inset-0 z-[61] grid place-items-center p-4 outline-none" onClick={() => setZoom(false)}>
              <Dialog.Title className="sr-only">{nameOf(m)}</Dialog.Title>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={nameOf(m)} className="max-h-[92dvh] max-w-full rounded-xl object-contain" />
              <Dialog.Close className="absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-white/90"><X size={20} /></Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </div>
  );
}

function RemoveButton({ onConfirm }: { onConfirm: () => void }) {
  const [ask, setAsk] = useState(false);
  return ask ? (
    <span className="flex gap-1">
      <button type="button" onClick={onConfirm} className="rounded-md bg-hot px-2 py-1 text-[11px] font-bold text-white">Remove</button>
      <button type="button" onClick={() => setAsk(false)} className="rounded-md px-2 py-1 text-[11px] font-semibold text-muted">Keep</button>
    </span>
  ) : (
    <button type="button" onClick={() => setAsk(true)} aria-label="Remove file" className="grid size-7 place-items-center rounded-md text-muted hover:bg-black/5 hover:text-hot"><Trash2 size={15} /></button>
  );
}

/** Read-only gallery for the review view: a big preview plus a strip of the rest. */
export function MediaViewer({ files, urlOf }: { files: MediaRow[]; urlOf: (m: MediaRow) => string | null }) {
  const [i, setI] = useState(0);
  const cur = files[Math.min(i, files.length - 1)];
  if (!cur) return <p className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">No media on this post yet.</p>;
  return (
    <div className="space-y-2">
      <MediaTile key={cur.id} m={cur} url={urlOf(cur)} large />
      {files.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Files on this post">
          {files.map((m, n) => (
            <button key={m.id} role="tab" aria-selected={n === i} onClick={() => setI(n)}
              className={clsx("relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl border-2 bg-surface2", n === i ? "border-accent" : "border-transparent")}>
              {urlOf(m) && isImage(m) && m.storage_path
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={urlOf(m) as string} alt="" className="size-full object-cover" />
                : isVideo(m) ? <Play size={20} className="text-muted" /> : <ExternalLink size={18} className="text-muted" />}
              <span className="absolute bottom-0.5 right-1 text-[10px] font-bold text-white drop-shadow">{n + 1}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

type Say = (tone: "ok" | "bad", text: string) => void;

/** Upload several images and videos at once, add a Drive link, preview and remove. */
export function MediaManager({ postId, files, urlOf, readOnly, say }: { postId: string; files: MediaRow[]; urlOf: (m: MediaRow) => string | null; readOnly: boolean; say: Say }) {
  const [busy, setBusy] = useState<string[]>([]);
  const [drag, setDrag] = useState(false);
  const [link, setLink] = useState("");
  const [linkKind, setLinkKind] = useState<"video" | "image" | "cover" | "other">("video");
  const input = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);

  async function upload(list: File[], forceKind?: "cover") {
    const sb = createClient();
    let added = 0;
    for (const file of list) {
      const kind = forceKind ?? (file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "image" : null);
      if (!kind) { say("bad", `${file.name} isn't an image or a video.`); continue; }
      setBusy((b) => [...b, file.name]);
      const path = `${postId}/${crypto.randomUUID().slice(0, 8)}-${file.name.replace(/[^\w.-]/g, "_")}`;
      const { error } = await sb.storage.from("social_media").upload(path, file, { contentType: file.type });
      if (error) {
        say("bad", /exceed|too large|size/i.test(error.message) ? `${file.name} is over the upload limit. Paste a Drive link for it instead.` : `${file.name}: ${error.message}`);
      } else {
        const r = await attachMedia(postId, { path, kind, mime: file.type, bytes: file.size });
        if (r.ok) added++; else { say("bad", r.error ?? "Couldn't attach."); await sb.storage.from("social_media").remove([path]); }
      }
      setBusy((b) => b.filter((x) => x !== file.name));
    }
    if (added) say("ok", added === 1 ? "File added." : `${added} files added.`);
  }

  async function addLink() {
    const r = await attachMedia(postId, { url: link, kind: linkKind });
    if (r.ok) { setLink(""); say("ok", "Link added."); } else say("bad", r.error ?? "Couldn't add the link.");
  }

  return (
    <div className="space-y-3">
      {files.length > 0 ? (
        <div className="grid grid-cols-2 gap-2.5">
          {files.map((m) => (
            <MediaTile key={m.id} m={m} url={urlOf(m)} onRemove={readOnly ? undefined : async () => { const r = await removeMedia(m.id); if (!r.ok) say("bad", r.error ?? "Couldn't remove it."); }} />
          ))}
        </div>
      ) : <p className="text-sm text-muted">Nothing attached yet. Add the images or videos for this post, one or many.</p>}

      {busy.length > 0 && (
        <ul className="space-y-1">{busy.map((n) => <li key={n} className="flex items-center gap-2 rounded-xl bg-accent-soft px-3 py-2 text-sm text-accent"><Loader2 size={15} className="animate-spin" /> Uploading {n}…</li>)}</ul>
      )}

      {!readOnly && (
        <>
          <div
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); upload([...e.dataTransfer.files]); }}
            className={clsx("flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-5 text-center transition", drag ? "border-accent bg-accent-soft" : "border-line bg-surface")}>
            <UploadCloud size={24} className="text-accent" />
            <p className="text-sm font-semibold">Drop images or videos here</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" className={btn.small} onClick={() => input.current?.click()}><UploadCloud size={14} /> Choose files</button>
              <button type="button" className={btn.small} onClick={() => coverInput.current?.click()}><ImagePlus size={14} /> Cover image</button>
            </div>
            <input ref={input} type="file" multiple hidden accept="image/*,video/*" onChange={(e) => { upload([...(e.target.files ?? [])]); e.target.value = ""; }} />
            <input ref={coverInput} type="file" hidden accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload([f], "cover"); e.target.value = ""; }} />
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="relative min-w-[200px] flex-1">
              <span className="sr-only">Drive link</span>
              <Link2 size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Or paste a Drive link" className={clsx(field, "!pl-10")} />
            </label>
            <select aria-label="What the link is" value={linkKind} onChange={(e) => setLinkKind(e.target.value as typeof linkKind)} className={clsx(field, "!w-auto")}>
              <option value="video">Video</option><option value="image">Image</option><option value="cover">Cover</option><option value="other">Other</option>
            </select>
            <button type="button" disabled={!link.trim()} onClick={addLink} className={btn.ghost}>Add link</button>
          </div>
        </>
      )}
    </div>
  );
}
