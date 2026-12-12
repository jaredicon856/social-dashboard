import { cache } from "react";
import { FIXTURES } from "./fixtures-flag";
import { createClient } from "./supabase/server";
import { buildSeed } from "./seed/build";
import { DEFAULT_LABELS, mergeLabels } from "./labels";
import type { Settings, Workspace } from "./types";

export const DEFAULT_SETTINGS: Settings = {
  feed_mix_goals: { Speaker: 60, Brand: 30, Inspiration: 10 },
  include_stories_in_mix: false,
  story_rule_enabled: true,
  default_times: { feed: "12:00", story: "18:00", youtube: "17:00", reshare: "18:00" },
  reveal_weekdays: [2],
  standing_tags: [],
  labels: DEFAULT_LABELS,
  default_hashtag_set_id: null,
};

/** One load per request, shared by the layout and the page. */
export const loadWorkspace = cache(async (): Promise<Workspace> => {
  if (FIXTURES) {
    const s = buildSeed();
    return {
      user: { email: "demo@local" }, ...s, media: [], hashtagSets: [], settings: DEFAULT_SETTINGS, readOnly: true,
      allowed: [{ email: "admin@projecticon.io", display_name: "Jared", active: true }],
    };
  }
  const sb = await createClient();
  const { data: claims } = await sb.auth.getClaims();
  const email = String(claims?.claims?.email ?? "");
  const [posts, platforms, media, cast, seasons, cohorts, cycles, templates, steps, allowed, settings, hashtagSets] = await Promise.all([
    sb.from("social_posts").select("*").order("scheduled_date").order("scheduled_time", { nullsFirst: true }).limit(5000),
    sb.from("social_post_platforms").select("*").limit(10000),
    sb.from("social_media").select("id,post_id,storage_path,drive_url,kind,mime,uploaded_by,created_at").order("created_at").limit(10000),
    sb.from("social_cast_members").select("*").order("episode_date"),
    sb.from("social_seasons").select("*").order("number"),
    sb.from("social_cohorts").select("*").order("name"),
    sb.from("social_cycles").select("*"),
    sb.from("social_templates").select("*").order("kind").order("name").order("id"),
    sb.from("social_template_steps").select("*").order("position"),
    sb.from("social_allowed_emails").select("email,display_name,active").order("email"),
    sb.from("social_settings").select("*"),
    sb.from("social_hashtag_sets").select("*").order("name"),
  ]);
  const kv = Object.fromEntries((settings.data ?? []).map((r) => [r.key, r.value]));
  return {
    user: { email },
    posts: posts.data ?? [], platforms: platforms.data ?? [], media: media.data ?? [], cast: cast.data ?? [],
    seasons: seasons.data ?? [], cohorts: cohorts.data ?? [], cycles: cycles.data ?? [], templates: templates.data ?? [],
    steps: steps.data ?? [], hashtagSets: hashtagSets.data ?? [], allowed: allowed.data ?? [],
    settings: { ...DEFAULT_SETTINGS, ...kv, labels: mergeLabels(kv.labels) }, readOnly: false,
  } as Workspace;
});
