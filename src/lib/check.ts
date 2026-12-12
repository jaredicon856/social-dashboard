import { preSubmitCheck, type CheckFailure } from "./scheduling";
import type { HashtagSetRow, MediaRow, PlatformRow, PostRow } from "./types";

/** The SOP 02 pre-post check, with the app's data. Used by the server before a post moves, and by the editor to show the result live. */
export function runCheck(a: {
  post: Pick<PostRow, "tags" | "hook" | "cta" | "collaborators" | "hashtag_set_id">;
  platforms: Pick<PlatformRow, "platform" | "format" | "caption" | "yt_title">[];
  media: Pick<MediaRow, "kind">[];
  standingTags: string[];
  hashtagSets: HashtagSetRow[];
  defaultSetId: string | null;
}): { ok: boolean; failures: CheckFailure[] } {
  // No saved sets yet means there is nothing to pick, so the check can't ask for one.
  const set = a.hashtagSets.find((s) => s.id === (a.post.hashtag_set_id ?? a.defaultSetId));
  const hashtags = a.hashtagSets.length === 0 ? ["none-defined"] : set?.tags ?? [];
  return preSubmitCheck({
    platforms: a.platforms.map((x) => ({ platform: x.platform, format: x.format, caption: x.caption, ytTitle: x.yt_title })),
    tags: a.post.tags, requiredTags: a.standingTags, hashtags,
    media: a.media.map((m) => ({ kind: m.kind ?? "other" })),
    hook: a.post.hook, cta: a.post.cta, isCollab: a.post.collaborators.length > 0, collaborators: a.post.collaborators,
  });
}
