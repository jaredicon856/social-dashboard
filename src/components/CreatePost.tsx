"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import clsx from "clsx";
import { Plus, X } from "lucide-react";
import { createPost } from "@/lib/actions";
import type { Platform } from "@/lib/scheduling";
import { btn, field } from "./ui";

const PLATS: Platform[] = ["instagram", "facebook", "youtube", "linkedin"];

export function CreatePost({
  open, onOpenChange, date, castId, cast, readOnly,
}: { open: boolean; onOpenChange: (o: boolean) => void; date?: string; castId?: string | null; cast: { id: string; name: string }[]; readOnly?: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [d, setD] = useState(date ?? "");
  const [time, setTime] = useState("12:00");
  const [placement, setPlacement] = useState<"Feed" | "Story" | "Reshare">("Feed");
  const [cm, setCm] = useState(castId ?? "");
  const [plats, setPlats] = useState<Platform[]>(["instagram", "facebook"]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-ink/40" />
        <Dialog.Content aria-describedby={undefined} className="fixed z-[70] bg-bg outline-none inset-x-0 bottom-0 rounded-t-[28px] p-5 pb-8 md:inset-auto md:left-1/2 md:top-1/2 md:w-[480px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[28px] animate-[rise_.2s_ease-out]">
          <div className="flex items-center justify-between mb-4">
            <Dialog.Title className="display text-2xl font-semibold">New post</Dialog.Title>
            <Dialog.Close className="grid size-10 place-items-center rounded-full hover:bg-black/5" aria-label="Close"><X size={20} /></Dialog.Close>
          </div>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const r = await createPost({ title, date: d, time: time || null, cast_member_id: cm || null, placement, platforms: plats, mix: cm ? "Speaker" : null });
                if (!r.ok) return setErr(r.error ?? "Couldn't create it.");
                onOpenChange(false);
                setTitle("");
                router.push(`${path}?post=${r.id}`, { scroll: false });
              });
            }}
          >
            <label className="block"><span className="label">What is it?</span>
              <input autoFocus required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Glenn · Behind the scenes Reel" className={field} /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="label">Date</span><input type="date" required value={d} onChange={(e) => setD(e.target.value)} className={field} /></label>
              <label className="block"><span className="label">Time</span><input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={field} /></label>
            </div>
            <div>
              <span className="label">Where</span>
              <div className="flex flex-wrap gap-1.5">
                {(["Feed", "Story", "Reshare"] as const).map((p) => (
                  <button type="button" key={p} aria-pressed={placement === p} onClick={() => setPlacement(p)} className={clsx("h-10 rounded-full px-4 text-sm font-semibold border", placement === p ? "bg-ink text-white border-ink" : "bg-surface border-line")}>{p}</button>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PLATS.map((p) => (
                  <button type="button" key={p} aria-pressed={plats.includes(p)} onClick={() => setPlats((s) => (s.includes(p) ? s.filter((x) => x !== p) : [...s, p]))}
                    className={clsx("h-9 rounded-full px-3.5 text-[13px] font-semibold border capitalize", plats.includes(p) ? "bg-accent text-white border-accent" : "bg-surface border-line text-muted")}>{p}</button>
                ))}
              </div>
            </div>
            <label className="block"><span className="label">Cast member (optional)</span>
              <select value={cm} onChange={(e) => setCm(e.target.value)} className={field}>
                <option value="">Not tied to one person</option>
                {cast.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select></label>
            {err && <p role="alert" className="rounded-xl bg-hot-soft px-4 py-2.5 text-sm text-hot">{err}</p>}
            <button disabled={pending || readOnly} className={clsx(btn.primary, "w-full h-12")}>{readOnly ? "Demo is read-only" : pending ? "Creating…" : "Create post"}</button>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function NewPostButton({ cast, date, castId, readOnly, label = "New post" }: { cast: { id: string; name: string }[]; date?: string; castId?: string; readOnly?: boolean; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className={btn.primary}><Plus size={17} /> {label}</button>
      <CreatePost open={open} onOpenChange={setOpen} cast={cast} date={date} castId={castId} readOnly={readOnly} />
    </>
  );
}
