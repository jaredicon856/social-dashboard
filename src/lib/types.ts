import type { Goal, ItemKind, Mix, Placement, Platform, Status } from "./scheduling";

export interface PostRow {
  id: string;
  cycle_id: string | null;
  template_step_id: string | null;
  cast_member_id: string | null;
  cohort_id: string | null;
  item_kind: ItemKind;
  title: string;
  post_type: string | null;
  phase: string | null;
  mix: Mix | null;
  goal: Goal | null;
  base_placement: Placement | null;
  placement: Placement | null;
  placement_auto_moved: boolean;
  scheduled_date: string;
  scheduled_time: string | null;
  timezone: string;
  date_locked: boolean;
  status: Status;
  owner_text: string | null;
  owner_emails: string[];
  hook: string | null;
  cta: string | null;
  source_footage: string | null;
  sop_ref: string | null;
  notes: string | null;
  tags: string[];
  collaborators: string[];
  manual_post: boolean;
  live_url: string | null;
  approved_by: string | null;
  approved_at: string | null;
  rejection_reason: string | null;
  rejected_by: string | null;
  rejected_at: string | null;
  hashtag_set_id: string | null;
  updated_at?: string;
}

export interface ContentTypeRow { id: string; name: string }
export interface HashtagSetRow { id: string; name: string; tags: string[] }
export interface StatusLogRow { id: number; post_id: string; from_status: string | null; to_status: string; by_email: string; reason: string | null; at: string }
export interface EditLogRow { id: number; entity: string; entity_id: string | null; label: string | null; action: string; field: string | null; old_value: string | null; new_value: string | null; by_email: string; at: string }

export interface PlatformRow {
  id: string;
  post_id: string;
  platform: Platform;
  format: string | null;
  caption: string | null;
  yt_title: string | null;
  yt_description: string | null;
  yt_tags: string[] | null;
  yt_playlist: string | null;
}

export interface MediaRow {
  id: string;
  post_id: string;
  storage_path: string | null;
  drive_url: string | null;
  kind: "image" | "video" | "cover" | "other" | null;
  mime: string | null;
  uploaded_by?: string | null;
  created_at?: string | null;
}

export interface SeasonRow { id: string; name: string; number: number }
export interface CohortRow { id: string; season_id: string; name: string; start_date: string | null; start_date_confirmed: boolean }
export interface CastRow {
  id: string;
  name: string;
  business: string | null;
  season_id: string | null;
  cohort_id: string | null;
  episode_date: string | null;
  episode_date_confirmed: boolean;
  handles: Record<string, string>;
}
export interface CycleRow {
  id: string;
  kind: "cast" | "cohort" | "organic" | "extra";
  template_id: string;
  cast_member_id: string | null;
  cohort_id: string | null;
  anchor_date: string;
  repeat_weeks: number | null;
  air_date?: string | null;
}
export interface StepRow {
  id: string; template_id: string; position: number; step: string; item_kind: ItemKind;
  offset_days: number | null; weekday: number | null; phase: string | null; post_type: string | null;
  mix: Mix | null; goal: Goal | null; placement: Placement | null; platforms: Platform[];
  owner_text: string | null; hook: string | null; cta: string | null; source_footage: string | null;
  sop_ref: string | null; notes: string | null; optional: boolean; repeat_per_member: boolean;
  calendar_label: string | null;
}
/** Extra spotlight-type plans count from their own date: the package send day or the podcast release day. */
export const ANCHORS = { package_send: { label: "Package send date", short: "T", blurb: "Counted from the day the package is sent (T)." }, podcast_release: { label: "Podcast release date", short: "P", blurb: "Counted from the podcast release day (P)." } } as const;
export const anchorOf = (t: { config?: Record<string, unknown> | null }): keyof typeof ANCHORS | null => { const a = t.config?.anchor; return a === "package_send" || a === "podcast_release" ? a : null; };
export interface TemplateRow { id: string; kind: "speaker_cycle" | "organic_week" | "cohort_reveal"; name: string; config: Record<string, unknown>; active?: boolean }
export interface AllowedEmailRow { email: string; display_name: string | null; active: boolean }

export interface Settings {
  labels: import("./labels").Labels;
  default_hashtag_set_id: string | null;
  feed_mix_goals: { Speaker: number; Brand: number; Inspiration: number };
  include_stories_in_mix: boolean;
  story_rule_enabled: boolean;
  default_times: { feed: string; story: string; youtube: string; reshare: string };
  reveal_weekdays: number[];
  standing_tags: string[];
}

export interface Workspace {
  user: { email: string };
  posts: PostRow[];
  platforms: PlatformRow[];
  media: MediaRow[];
  cast: CastRow[];
  seasons: SeasonRow[];
  cohorts: CohortRow[];
  cycles: CycleRow[];
  templates: TemplateRow[];
  steps: StepRow[];
  hashtagSets: HashtagSetRow[];
  contentTypes: ContentTypeRow[];
  allowed: AllowedEmailRow[];
  settings: Settings;
  /** Local demo mode: edits are not saved. */
  readOnly: boolean;
}
