import { findPlaceholders } from "./generate";
import { STATUS_ORDER, type Platform, type Status } from "./types";

const idx = (s: Status) => STATUS_ORDER.indexOf(s);

/** Forward one step at a time, or back to In progress or Ready for approval. */
export function canTransition(from: Status, to: Status): boolean {
  if (from === to) return false;
  if (idx(to) === idx(from) + 1) return true;
  return idx(to) < idx(from) && (to === "In progress" || to === "Ready for approval");
}

/** The publish and schedule actions exist only for Approved posts. */
export const canSchedule = (status: Status) => status === "Approved";

export type EditedField = "caption" | "media" | "date" | "tags" | "other";

/** Editing an Approved or Scheduled post sends it back to Ready for approval. */
export function onEdit(status: Status, changed: EditedField[]) {
  const sensitive = changed.some((f) => f !== "other");
  if ((status === "Approved" || status === "Scheduled") && sensitive) {
    return { status: "Ready for approval" as Status, clearApproval: true, pullFromQueue: status === "Scheduled" };
  }
  return { status, clearApproval: false, pullFromQueue: false };
}

export interface CheckInput {
  platforms: { platform: Platform; format?: string | null; caption?: string | null; ytTitle?: string | null }[];
  tags: string[];
  requiredTags: string[];
  hashtags: string[];
  media: { kind: "image" | "video" | "cover" | "other" }[];
  hook?: string | null;
  cta?: string | null;
  isCollab: boolean;
  collaborators: string[];
}
export interface CheckFailure {
  code: string;
  message: string;
}

const NAME: Record<string, string> = { instagram: "Instagram", facebook: "Facebook", youtube: "YouTube", linkedin: "LinkedIn" };
const VIDEO_FORMATS = ["reel", "short", "full"];
const COVER_FORMATS = ["reel", "full"];

/** SOP 02 pre-post check. The post cannot be Approved until failures is empty. */
export function preSubmitCheck(p: CheckInput): { ok: boolean; failures: CheckFailure[] } {
  const f: CheckFailure[] = [];
  if (p.platforms.length === 0) f.push({ code: "no_platform", message: "Pick at least one platform." });
  for (const pl of p.platforms) {
    if (!pl.caption?.trim()) f.push({ code: "caption", message: `${NAME[pl.platform] ?? pl.platform}: caption is missing.` });
    for (const ph of findPlaceholders(pl.caption)) f.push({ code: "placeholder", message: `${NAME[pl.platform] ?? pl.platform}: fill in ${ph}.` });
    if (pl.platform === "youtube" && !pl.ytTitle?.trim()) f.push({ code: "yt_title", message: "YouTube: title is missing." });
    const fmt = pl.format?.toLowerCase() ?? "";
    if (VIDEO_FORMATS.includes(fmt) && !p.media.some((m) => m.kind === "video"))
      f.push({ code: "media_shape", message: `${NAME[pl.platform] ?? pl.platform} ${fmt}: needs a video.` });
    if (COVER_FORMATS.includes(fmt) && !p.media.some((m) => m.kind === "cover"))
      f.push({ code: "cover", message: `${NAME[pl.platform] ?? pl.platform} ${fmt}: needs a cover image.` });
  }
  if (p.media.length === 0) f.push({ code: "media", message: "Attach media or a Drive link." });
  // Team tags are a suggestion, not a gate: p.requiredTags is only used to prompt in the screens.
  if (p.hashtags.length === 0) f.push({ code: "hashtags", message: "Add a hashtag set." });
  if (p.isCollab && p.collaborators.length === 0) f.push({ code: "collab", message: "Collab post needs a collaborator." });
  for (const ph of [...findPlaceholders(p.hook), ...findPlaceholders(p.cta)])
    f.push({ code: "placeholder", message: `Fill in ${ph} in the hook or CTA.` });
  return { ok: f.length === 0, failures: f };
}

/** The SOP 02 check gates only the approval itself. Planning a post (Idea, In progress, Ready for approval) and marking it Live or Done never need full content. */
export function needsPreCheck(from: Status, to: Status): boolean {
  const gate = idx("Approved");
  return idx(from) < gate && (to === "Approved" || to === "Scheduled");
}
