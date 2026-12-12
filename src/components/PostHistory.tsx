"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { postHistory } from "@/lib/actions";
import { usePeople } from "./LabelsContext";
import type { EditLogRow, StatusLogRow } from "@/lib/types";

const FIELD: Record<string, string> = {
  title: "title", scheduled_date: "date", scheduled_time: "time", hook: "hook", cta: "call to action", notes: "notes", owner_text: "owner",
  tags: "tags", collaborators: "collaborators", live_url: "live link", mix: "content type", goal: "goal", base_placement: "placement",
  post_type: "post name", phase: "phase", hashtag_set_id: "hashtag set", source_footage: "source footage", sop_ref: "SOP", manual_post: "manual posting",
  date_locked: "date lock", caption: "caption", yt_title: "YouTube title", yt_description: "YouTube description", yt_playlist: "YouTube playlist", yt_tags: "YouTube tags",
};

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const short = (v: string | null) => (v == null || v === "" ? "empty" : v.length > 60 ? `${v.slice(0, 57)}…` : v);
const LONG = (e: EditLogRow) => (e.old_value?.length ?? 0) > 60 || (e.new_value?.length ?? 0) > 60;
const article = (w: string) => (/^[aeiou]/i.test(w) ? "an" : "a");

type Entry = { key: string; at: string; by: string; text: string; note?: string | null };

function toEntries(status: StatusLogRow[], edits: EditLogRow[]): Entry[] {
  const out: Entry[] = [];
  for (const s of status) {
    const text = s.from_status === null ? `created it as ${s.to_status}`
      : s.to_status === "Approved" ? "approved it"
      : s.from_status === "Ready for approval" && s.to_status === "In progress" && s.reason ? "sent it back"
      : `moved it from ${s.from_status} to ${s.to_status}`;
    out.push({ key: `s${s.id}`, at: s.at, by: s.by_email, text, note: s.reason });
  }
  for (const e of edits) {
    const f = FIELD[e.field ?? ""] ?? e.field ?? "";
    const text = e.entity === "post file" ? (e.action === "created" ? `added ${article(e.label ?? "file")} ${e.label ?? "file"}` : `removed ${article(e.label ?? "file")} ${e.label ?? "file"}`)
      : e.entity === "post" && e.label && ["instagram", "facebook", "youtube", "linkedin"].includes(e.label) ? `edited the ${e.label} ${f}`
      : LONG(e) ? `edited the ${f}` : `changed ${f} from "${short(e.old_value)}" to "${short(e.new_value)}"`;
    out.push({ key: `e${e.id}`, at: e.at, by: e.by_email, text });
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

/** Every status change, approval, rejection and edit on one post, newest first. */
export function PostHistory({ postId, version }: { postId: string; version: string }) {
  const [rows, setRows] = useState<Entry[] | null>(null);
  const nameOf = usePeople();
  // Reload whenever the post changes (status, edits, files), so the list is never a step behind.
  useEffect(() => {
    let live = true;
    postHistory(postId).then((h) => { if (live) setRows(toEntries(h.status, h.edits)); }).catch(() => live && setRows([]));
    return () => { live = false; };
  }, [postId, version]);
  if (!rows) return <p className="flex items-center gap-2 text-sm text-muted"><Loader2 size={16} className="animate-spin" /> Loading history…</p>;
  if (!rows.length) return <p className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">Nothing has changed on this post yet.</p>;
  return (
    <ol className="space-y-3">
      {rows.map((r) => (
        <li key={r.key} className="rounded-2xl border border-line bg-surface px-4 py-3 text-sm">
          <p><span className="font-semibold">{nameOf(r.by)}</span> {r.text}</p>
          {r.note && <p className="mt-1 rounded-lg bg-hot-soft px-3 py-2 text-hot">“{r.note}”</p>}
          <p className="mt-1 text-xs text-muted">{when(r.at)} Central</p>
        </li>
      ))}
    </ol>
  );
}
