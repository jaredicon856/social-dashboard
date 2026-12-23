import { addDays, mondayOf } from "./scheduling";
import type { PostRow, Workspace } from "./types";

export type Kind = "speaker" | "reveal" | "organic" | "story" | "reshare" | "task";

export const KIND_META: Record<Kind, { label: string; color: string }> = {
  speaker: { label: "Spotlight", color: "var(--t-speaker)" },
  reveal: { label: "Cast reveal", color: "var(--t-reveal)" },
  organic: { label: "Organic feed", color: "var(--t-organic)" },
  story: { label: "Story", color: "var(--t-story)" },
  reshare: { label: "Reshare", color: "var(--t-reshare)" },
  task: { label: "Task", color: "var(--t-task)" },
};

export function cycleKinds(w: Workspace) {
  return new Map(w.cycles.map((c) => [c.id, c.kind]));
}

export function kindOf(p: PostRow, kinds: Map<string, string>): Kind {
  if (p.item_kind === "task") return "task";
  const ck = p.cycle_id ? kinds.get(p.cycle_id) : undefined;
  if (ck === "cohort" || (p.post_type ?? "").startsWith("Cast reveal")) return "reveal";
  if (ck === "cast" || ck === "extra") return "speaker";
  if (p.placement === "Reshare") return "reshare";
  if (p.placement === "Story") return "story";
  return "organic";
}

export const STATUS_STYLE: Record<string, { bg: string; fg: string }> = {
  Idea: { bg: "#eeeaf0", fg: "#625c70" },
  "In progress": { bg: "#dde8f6", fg: "#27538a" },
  "Ready for approval": { bg: "#fbefd2", fg: "#8a5a05" },
  Approved: { bg: "#dcefdc", fg: "#216a2c" },
  Scheduled: { bg: "#dff3f8", fg: "#0a6b84" },
  Live: { bg: "#8e3b90", fg: "#ffffff" },
  Done: { bg: "#ebe2d6", fg: "#4f4538" },
};

/** One format for a cohort everywhere: "Season 2, Cohort 2". Rename the season or cohort and every screen follows. */
export function cohortLabel(season: { name: string } | undefined | null, cohort: { name: string } | undefined | null) {
  if (!cohort) return season?.name ?? "";
  if (!season || cohort.name.toLowerCase().startsWith(season.name.toLowerCase())) return cohort.name;
  return `${season.name}, ${cohort.name}`;
}

export const PLATFORM_LABEL: Record<string, string> = { instagram: "IG", facebook: "FB", youtube: "YT", linkedin: "LI" };

export function fmtDate(d: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) {
  const [y, m, da] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, da)).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });
}

export function fmtTime(t: string | null) {
  if (!t) return "All day";
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

/** Today's date in the team's time zone. */
export function todayIso(tz = "America/Chicago") {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
}

export const weekRange = (d: string) => ({ from: mondayOf(d), to: addDays(mondayOf(d), 6) });

export function platformsOf(w: Workspace, postId: string) {
  return w.platforms.filter((p) => p.post_id === postId);
}
