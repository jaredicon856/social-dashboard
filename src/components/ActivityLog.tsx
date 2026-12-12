import type { EditLogRow } from "@/lib/types";
import { Card } from "./ui";

const FIELD: Record<string, string> = { scheduled_date: "date", scheduled_time: "time", owner_text: "owner", live_url: "live link", base_placement: "placement", episode_date: "episode date", start_date: "start date", start_date_confirmed: "start date confirmed", episode_date_confirmed: "episode date confirmed", offset_days: "days from the anchor date", post_type: "post name", hashtag_set_id: "hashtag set" };
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const short = (v: string | null) => (v == null || v === "" ? "empty" : v.length > 48 ? `${v.slice(0, 45)}…` : v);

function line(e: EditLogRow) {
  const what = `${e.entity}${e.label ? ` "${short(e.label)}"` : ""}`;
  if (e.action === "created") return `added ${what}`;
  if (e.action === "deleted") return `deleted ${what}`;
  const f = FIELD[e.field ?? ""] ?? (e.field ?? "").replace(/_/g, " ");
  return `changed ${f} of ${what}: ${short(e.old_value)} → ${short(e.new_value)}`;
}

/** The most recent edits across the whole app: who changed what, and when. */
export function ActivityLog({ rows }: { rows: EditLogRow[] }) {
  return (
    <Card className="p-5">
      <h2 className="display text-xl font-semibold mb-1">Activity log</h2>
      <p className="text-sm text-muted mb-3">Every edit to posts, cast, seasons, cohorts, templates and settings, with who made it. Status changes and approvals are on each post&apos;s History tab.</p>
      {rows.length === 0 ? <p className="text-sm text-muted">No edits yet.</p> : (
        <ul className="max-h-96 divide-y divide-line overflow-y-auto rounded-xl border border-line bg-surface">
          {rows.map((e) => (
            <li key={e.id} className="px-4 py-2.5 text-sm">
              <span className="font-semibold capitalize">{e.by_email.split("@")[0]}</span> {line(e)}
              <span className="block text-xs text-muted">{when(e.at)} Central</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
