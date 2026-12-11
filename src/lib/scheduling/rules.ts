import { addDays, diffDays, monthOf, toInstant, DEFAULT_TZ } from "./dates";
import type { ISODate, ItemKind, Mix, Placement, Scope, Status, TemplateStep } from "./types";

/* ---------- Story rule ---------- */

interface StoryRuleItem {
  scope: Scope;
  itemKind: ItemKind;
  date: ISODate;
  basePlacement: Placement | null;
  placement: Placement | null;
  placementAutoMoved: boolean;
}

/**
 * On any day a cast member post goes out, organic Feed posts move to Story. Idempotent: placement
 * is always recomputed from basePlacement, so turning the rule off or moving the speaker post
 * restores the Feed post.
 */
export function applyStoryRule<T extends StoryRuleItem>(items: T[], opts: { enabled: boolean }): T[] {
  const speakerDays = new Set(items.filter((i) => i.scope === "cast" && i.itemKind === "post").map((i) => i.date));
  return items.map((i) => {
    const move =
      opts.enabled && i.scope === "organic" && i.basePlacement === "Feed" && speakerDays.has(i.date);
    return { ...i, placement: move ? "Story" : i.basePlacement, placementAutoMoved: move };
  });
}

/* ---------- Anchor changes and locks ---------- */

export interface CyclePost {
  id: string;
  stepId: string | null;
  date: ISODate;
  dateLocked: boolean;
}

/** New episode or cohort date: unlocked posts recompute, locked posts keep their date. */
export function rescheduleCycle(
  posts: CyclePost[],
  steps: TemplateStep[],
  newAnchor: ISODate,
): { id: string; date: ISODate; changed: boolean }[] {
  const byId = new Map(steps.map((s) => [s.id, s]));
  return posts.map((p) => {
    const step = p.stepId ? byId.get(p.stepId) : undefined;
    if (p.dateLocked || !step || step.offsetDays == null) return { id: p.id, date: p.date, changed: false };
    const date = addDays(newAnchor, step.offsetDays);
    return { id: p.id, date, changed: date !== p.date };
  });
}

export function moveByHand(newDate: ISODate): { date: ISODate; dateLocked: true } {
  return { date: newDate, dateLocked: true };
}

/** "Reset to template": snap back to anchor + offset and unlock. */
export function resetToTemplate(step: TemplateStep, anchor: ISODate): { date: ISODate; dateLocked: false } {
  if (step.offsetDays == null) throw new Error("Step has no offset to reset to");
  return { date: addDays(anchor, step.offsetDays), dateLocked: false };
}

/* ---------- Feed mix ---------- */

export interface MixPost {
  itemKind: ItemKind;
  date: ISODate;
  placement: Placement | null;
  mix: Mix | null;
}
export type MixGoals = Record<Mix, number>;
export const DEFAULT_MIX_GOALS: MixGoals = { Speaker: 60, Brand: 30, Inspiration: 10 };

export function feedMix(posts: MixPost[], month: string, goals: MixGoals, opts: { includeStories: boolean }) {
  const counted = posts.filter(
    (p) =>
      p.itemKind === "post" &&
      p.mix &&
      monthOf(p.date) === month &&
      (p.placement === "Feed" || (opts.includeStories && p.placement === "Story")),
  );
  const total = counted.length;
  const rows = (Object.keys(goals) as Mix[]).map((mix) => {
    const count = counted.filter((p) => p.mix === mix).length;
    const pct = total === 0 ? null : (count / total) * 100;
    return { mix, count, pct, goal: goals[mix], delta: pct === null ? null : pct - goals[mix] };
  });
  return { total, rows };
}

/* ---------- Home "Problems" ---------- */

export interface ProblemPost {
  id: string;
  itemKind: ItemKind;
  date: ISODate;
  time?: string | null;
  timezone?: string;
  status: Status;
  placement: Placement | null;
  hasMedia: boolean;
  hasCaption: boolean;
}
export interface Problem {
  type: "due_not_approved" | "approved_incomplete" | "no_feed_post";
  postId?: string;
  date: ISODate;
  message: string;
}
const APPROVED_OR_LATER: Status[] = ["Approved", "Scheduled", "Live", "Done"];

export function problems(posts: ProblemPost[], now: Date, range: { from: ISODate; to: ISODate }): Problem[] {
  const out: Problem[] = [];
  const horizon = now.getTime() + 48 * 3_600_000;
  for (const p of posts) {
    if (p.itemKind !== "post") continue;
    const due = toInstant(p.date, p.time, p.timezone ?? DEFAULT_TZ).getTime();
    if (!APPROVED_OR_LATER.includes(p.status) && due <= horizon) {
      out.push({ type: "due_not_approved", postId: p.id, date: p.date, message: `Due ${p.date}, status ${p.status}` });
    }
    if (p.status === "Approved" && (!p.hasMedia || !p.hasCaption)) {
      out.push({ type: "approved_incomplete", postId: p.id, date: p.date, message: "Approved but missing media or caption" });
    }
  }
  const feedDays = new Set(posts.filter((p) => p.itemKind === "post" && p.placement === "Feed").map((p) => p.date));
  for (let n = 0; n <= diffDays(range.to, range.from); n++) {
    const d = addDays(range.from, n);
    if (!feedDays.has(d)) out.push({ type: "no_feed_post", date: d, message: `No feed post on ${d}` });
  }
  return out;
}
