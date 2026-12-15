/** Plain names for database columns, used wherever an edit is described to people. */
export const FIELD_NAME: Record<string, string> = {
  title: "title", scheduled_date: "date", scheduled_time: "time", hook: "hook", cta: "call to action", notes: "notes", owner_text: "owner",
  tags: "tags", collaborators: "collaborators", live_url: "live link", mix: "content type", goal: "goal", base_placement: "placement",
  post_type: "post type", phase: "phase", hashtag_set_id: "hashtag set", source_footage: "source footage", sop_ref: "SOP", manual_post: "manual posting",
  date_locked: "date lock", caption: "caption", yt_title: "YouTube title", yt_description: "YouTube description", yt_playlist: "YouTube playlist",
  yt_tags: "YouTube tags", episode_date: "episode date", start_date: "start date", start_date_confirmed: "start date confirmed",
  episode_date_confirmed: "episode date confirmed", offset_days: "days from the anchor date", business: "business", handles: "social links", tagging_notes: "tagging notes",
};

export const PLATFORM_NAME: Record<string, string> = { instagram: "Instagram", facebook: "Facebook", youtube: "YouTube", linkedin: "LinkedIn" };
export const article = (w: string) => (/^[aeiou]/i.test(w) ? "an" : "a");
