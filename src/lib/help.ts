/** Plain-language help, one entry per screen. Shown by the "?" button and on /help. */
export interface HelpEntry { title: string; body: string[] }

export const HELP: Record<string, HelpEntry> = {
  home: { title: "Home", body: ["Your daily view. The purple card is the next episode and how far along its posts are.", "Today shows what is due. Needs approval lists posts marked ready. Needs attention flags late approvals and empty days."] },
  calendar: { title: "Calendar", body: ["Every scheduled post in one place. Each color is a type: spotlight, cast reveal, organic, story, reshare.", "Tap a post to open it. On a computer, drag a post to another day to move it. A moved post keeps its new date even if the episode date changes later."] },
  posts: { title: "Posts", body: ["Every post in date order. Use the filters to find late posts or one person's plan.", "Tick several posts and approve them together. Open any post to write the caption, add media and change its status."] },
  cast: { title: "Cast", body: ["One card per person. Add a cast member with their episode date and the app builds their whole plan.", "Open a person to see their posts as a timeline. If their episode date moves, change it once and the plan follows."] },
  seasons: { title: "Seasons", body: ["Seasons group cohorts, and each cohort has a start date. The cast reveal posts are counted back from that date.", "Set the start date, add the cast to the cohort, then choose Rebuild reveal schedule."] },
  timeline: { title: "Timeline", body: ["A zoomed-out view of every plan on one line. Use it to spot weeks that are crowded or empty.", "The red line is today. Switch between 8, 12 and 26 weeks at the top right."] },
  templates: { title: "Templates", body: ["Templates are the rules behind each plan: which posts and tasks happen, and how many days from the episode date.", "Change a template and new plans use it. Plans you already made stay as they are."] },
  settings: { title: "Settings", body: ["Team access lists who can sign in. Add a teammate's email to let them in.", "Here you also set the feed mix goals, default post times, and your own password."] },
};

export const STATUSES: [string, string][] = [
  ["Idea", "The post exists but nobody has started it."],
  ["In progress", "Someone is writing the caption or making the media."],
  ["Ready for approval", "Finished and waiting for review."],
  ["Approved", "Reviewed and good to go."],
  ["Scheduled", "Approved and set for its date."],
  ["Live", "Published on the platform."],
  ["Done", "Finished, and no further action is needed."],
];
