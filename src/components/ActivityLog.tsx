import type { EditLogRow } from "@/lib/types";
import { FIELD_NAME as FIELD, PLATFORM_NAME, article } from "@/lib/fieldNames";
import { Card } from "./ui";

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const short = (v: string | null) => (v == null || v === "" ? "empty" : v.length > 48 ? `${v.slice(0, 45)}…` : v);

const SETTING: Record<string, string> = { labels: "labels and colors", standing_tags: "standing tags", feed_mix_goals: "feed mix goals", default_times: "default posting times", default_hashtag_set_id: "default hashtag set", story_rule_enabled: "the Story rule", include_stories_in_mix: "Stories in the mix", reveal_weekdays: "reveal weekdays" };

function line(e: EditLogRow, titles: Record<string, string>) {
  const post = e.entity_id ? titles[e.entity_id] : undefined;
  const of = post ? ` of "${short(post)}"` : "";
  if (e.entity === "post file") { const k = e.label ?? "file"; return e.action === "created" ? `added ${article(k)} ${k}${post ? ` to "${short(post)}"` : ""}` : `removed ${article(k)} ${k}${post ? ` from "${short(post)}"` : ""}`; }
  if (e.entity === "post" && e.action === "edit" && PLATFORM_NAME[e.label ?? ""]) {
    const f = FIELD[e.field ?? ""] ?? (e.field ?? "").replace(/_/g, " ");
    return `edited the ${PLATFORM_NAME[e.label as string]} ${f}${of}`;
  }
  if (e.entity === "setting") return `${e.action === "created" ? "set up" : "changed"} ${SETTING[e.label ?? ""] ?? `the ${e.label} setting`}`;
  const what = `${e.entity}${e.label ? ` "${short(e.label)}"` : ""}`;
  if (e.action === "created") return `added ${what}`;
  if (e.action === "deleted") return `deleted ${what}`;
  const f = FIELD[e.field ?? ""] ?? (e.field ?? "").replace(/_/g, " ");
  if ((e.old_value?.length ?? 0) > 60 || (e.new_value?.length ?? 0) > 60) return `edited the ${f} of ${what}`;
  return `changed ${f} of ${what}: ${short(e.old_value)} → ${short(e.new_value)}`;
}

/** The most recent edits across the whole app: who changed what, and when. */
export function ActivityLog({ rows, people = {}, titles = {} }: { rows: EditLogRow[]; people?: Record<string, string>; titles?: Record<string, string> }) {
  const nameOf = (e: string) => people[e.toLowerCase()] ?? e.split("@")[0].replace(/^./, (c) => c.toUpperCase());
  return (
    <Card className="p-5">
      <h2 className="display text-xl font-semibold mb-1">Activity log</h2>
      <p className="text-sm text-muted mb-3">Every edit to posts, cast, seasons, cohorts, templates and settings, with who made it. Status changes and approvals are on each post&apos;s History tab.</p>
      {rows.length === 0 ? <p className="text-sm text-muted">No edits yet.</p> : (
        <ul className="max-h-96 divide-y divide-line overflow-y-auto rounded-xl border border-line bg-surface">
          {rows.map((e) => (
            <li key={e.id} className="px-4 py-2.5 text-sm">
              <span className="font-semibold">{nameOf(e.by_email)}</span> {line(e, titles)}
              <span className="block text-xs text-muted">{when(e.at)} Central</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
