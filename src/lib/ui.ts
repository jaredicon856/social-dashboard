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
  if (ck === "cast") return "speaker";
  if (p.placement === "Reshare") return "reshare";
  if (p.placement === "Story") return "story";
  return "organic";
}

export const STATUS_STYLE: Record<string, { bg: string; fg: string }> = {
  Idea: { bg: "#eceae3", fg: "#6b665a" },
  "In progress": { bg: "#dde8f6", fg: "#27538a" },
  "Ready for approval": { bg: "#fbefd2", fg: "#8a5a05" },
  Approved: { bg: "#dcefdc", fg: "#216a2c" },
  Scheduled: { bg: "#d6ece9", fg: "#0e5f5c" },
  Live: { bg: "#0e5f5c", fg: "#ffffff" },
  Done: { bg: "#e6e0d2", fg: "#4f4a3f" },
};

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
