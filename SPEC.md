# Speaker Island Social Dashboard: Build Spec for Albino

Dec 10, 2026 · Owner: Jared · Builder: Albino · Rewritten after Jared and Albino's call on Dec 10

## Summary

Albino builds a Speaker Island branded web app where the team plans, approves and schedules every social post for each episode release, and sees how the accounts perform. It replaces the "Speaker Island Spotlight Cycle Template" Claude Sheet that Miah built. The sheet stays as the reference for the scheduling logic, and Miah's Loom on the Trello card walks through it. The dashboard itself must look and work like an app, not a spreadsheet.

Picture it as a mix of two things the team already uses: the founder dashboard at speakerisland.com/founder-dashboard, which shows the numbers at a glance behind a simple login, and the Speaker Island portal, which organizes everything by season and cohort.

The core job: anyone on the team logs in, clicks a cast member and sees that person's upcoming posts, the type of each post and their episode launch date. Or they open the global view and see everything scheduled across the account for the next 30 to 60 days. Every screen follows the episode release process in the SOPs, which runs over about six weeks per episode.

Build it in three phases. Phase 1 is the planner and approval queue with no platform connections. Phase 2 pulls Instagram, Facebook and YouTube metrics into dashboard widgets. Phase 3, publishing straight to the platforms, is optional and waits on Jared's decision. Each phase works on its own, so the team gets value before the hardest part.

## Why the sheet gets replaced

- The team wants to log in, approve content and get a clear visual on how posts perform. A sheet can't give them that.
- A Claude Sheet has no API that an outside app can read from or write to in real time, so it can't act as the dashboard's database.
- Approvals, publishing records and metrics need a real database with user logins and an audit log of who approved what and when.
- Adding a new cast member in the sheet needs Claude to wire up a new tab. In the dashboard it is one button.

Albino uses the sheet as the source for the rules: the step lists, day offsets, owners, hooks, CTAs and SOP references. Claude can export every tab to CSV for the first data import. The sheet is one framework for the content. Don't copy its layout.

## Design direction

- App first. Screens use cards, calendars, timelines and widgets. A table is fine where it helps, such as the posts log, but no main screen should look like a spreadsheet.
- Speaker Island branded throughout: the Speaker Island logo, colors and type.
- Widgets at the top, like the founder dashboard: follower count, followers gained and the other numbers listed under Home.
- Organized like the portal: cast members grouped by season and cohort.
- Simple sign-in for every user.
- Albino fine-tunes the UI and UX, and Jared reviews it before the team starts using it.
- Every view is built around Project ICON's own episode release process and SOPs, not a generic social media tool.

## Users and access

Phase 1 keeps access simple: every user is an admin, with no role hierarchy. Users: Jared, the Marketing Director, Miah (Social Media Manager), the Paid Ads Lead, the editor, Justin, Reece and the rest of the team.

The approval step stays. Posts still move through approval before anyone schedules them, and the Marketing Director approves each week's posts in one batch (SOP 01), with Jared as backup. Because everyone is an admin, approval works as a status step with a logged approver, not a permission lock.

Roles parked for later, if the team needs them:

- Admin: Jared. Settings, connected accounts and user access.
- Approver: Marketing Director. Approve or reject posts, one at a time or a week at once.
- Planner: Miah. Create and edit posts, upload media, submit for approval, schedule and mark live.
- Contributor: Paid Ads Lead, editor. Comment, attach media, edit fields assigned to them.
- Viewer: Justin, Reece, rest of team. See everything and comment.

## Screens

Each screen maps to a tab in the current sheet so the team recognizes the content, but each one is laid out as an app screen.

### Home dashboard (replaces the top of Overall Calendar)

- Widgets row: total followers, followers gained, and reach and views for the last 7 and 30 days, per platform. These fill in from Phase 2.
- Posting today: each post with status, platform icons and a button to open it.
- Waiting for approval: count and list, with "Approve week".
- Problems: any post due within 48 hours that is not Approved, any approved post missing media or a caption, any day with no feed post.
- Feed mix for the month: actual against goal for Speaker, Brand and Inspiration, counting feed posts only.

### Cast members (replaces each speaker tab, such as Glenn Way)

- A list of cast members grouped by season and cohort, the same way the Speaker Island portal is organized. Each shows handles, business, cohort and episode date.
- Clicking a cast member opens their page. At the top: their episode launch date and where they are in the release process. Below: every post for that person, with its type, platforms, date and status.
- "New post" on the cast member's page creates a post already linked to them.
- "Add cast member" asks for the name and episode date, then creates the full spotlight cycle from the Speaker Cycle template.
- Changing the episode date moves every unlocked post in that cast member's cycle.
- The page shows the cycle as a checklist by phase, plus the results report from SOP 01 step 16 once the cycle ends.

### Calendar (replaces Overall Calendar)

- Global view: every scheduled post across the whole account for the next 30 to 60 days.
- Month and week views. Each post shows as a card labeled "Who · What (Platforms)", colored by type: speaker, cast reveal, organic feed, Story, reshare.
- Drag a card to another day to move it. A moved post stays locked to its new date when the episode date changes later.
- Filters: platform, cast member, season or cohort, status, owner, type.
- Status badge on every card, so an unapproved post due tomorrow stands out.

### Timeline (replaces Timeline)

- Week-by-week bars with one row per cast member phase (prep and approval, press week, episode drop, post-episode), plus rows for cohort reveals and organic feed, Story and reshare posts.
- Current week highlighted. Click a bar to open those posts.

### Posts log and approval queue (replaces All Posts List)

- Every post in the queue in one sortable list: date, time, post, cast member, platforms, placement, mix, owner, status.
- Select many rows to approve, reject, reassign or reschedule in one action.
- Export to CSV.

### Post editor

Opens as a side panel from any screen. Miah uploads the image or video, writes the caption and sets the schedule here. Fields:

- Date, time and time zone (America/Chicago by default, matching the sheet).
- Cast member, type, phase, mix (Speaker, Brand, Inspiration), goal (Grow or Apply), placement (Feed, Story, Reshare).
- Platforms, each with its own caption: Instagram, Facebook, YouTube, LinkedIn. YouTube adds title, description, tags and playlist.
- Hook and CTA, prefilled from the template.
- Media upload, or a link to the Drive file. Cover image for Reels and YouTube.
- Tags and collaborators. The standing tag list from SOP 02 fills in on every post: Reece, Jared, Justin, the Marketing Director, the Social Media Manager and every cast member, plus the featured cast member and their business.
- Hashtags, pulled from a saved set in Settings.
- Source footage, SOP reference, owner, notes and comments.
- Approval history: who submitted, who approved, when, and any rejection reason.
- After publishing: the live link and the post's metrics.

### Templates (replaces Speaker Cycle and Organic Cycle)

- Speaker Cycle template: the list of steps, each with a day offset from the episode date, phase, platforms, owner, hook and CTA, goal, source footage and SOP.
- Organic weekly template: one row per weekday post, with placement and mix, a start week and the number of weeks to repeat.
- Cohort reveal template: steps counted back from a cohort start date.
- Editing a template changes future cycles only. Cycles already created keep their posts.

### Seasons and cohorts (replaces S2 Reveals)

- One page per season and cohort with the start date, its cast members and the reveal schedule generated from the cohort reveal template.
- Cohort 2 is the first one loaded.

### Analytics (Phase 2)

- Account metrics per platform over time: followers, followers gained, reach, views, profile visits, link clicks.
- Post metrics: views, reach, likes, comments, shares, saves. SOP 01 treats shares and saves as the main Grow numbers, so rank posts by those by default.
- Cast member cycle report: totals for every post in one cast member's cycle, compared with earlier cast members.
- Mix report: which post types bring followers and which bring applications.
- Applications: count of keyword comments and ManyChat or form applications tied to Apply posts, if Jared connects that data.

### Settings

- Connected accounts and users.
- Standing tag list, hashtag sets, feed mix goals, default posting times per platform and day.

## How scheduling works

These rules come from the sheet and must behave the same way in the dashboard.

- A cast member's post date is the episode date plus the step's day offset. Example: the cast reveal podcast sits at minus 7 days.
- A cohort reveal post's date is the cohort start date plus the step's offset.
- Organic posts repeat every week from the start week, on the weekday in the template.
- On any day a cast member post goes out, organic feed posts for that day move to Stories by themselves, so the feed stays on the cast member.
- A post someone has moved by hand stays locked to its date when the anchor date changes. A "reset to template" action unlocks it.
- Internal steps such as "confirm spotlight week" or "record results" show as tasks, not posts, and never publish.

## Approval and status rules

Status order: Idea, In progress, Ready for approval, Approved, Scheduled, Live, Done.

- Only Approved posts can be scheduled or published. The publish button doesn't exist until a post is Approved.
- Editing the caption, media, date or tags of an Approved or Scheduled post sends it back to Ready for approval and pulls it from any platform queue.
- The Marketing Director can approve a whole week in one action, matching SOP 01.
- Moving a post to Ready for approval runs the SOP 02 pre-post check. The post can't be submitted until every item passes: caption for each platform, required tags present, hashtags added, media in the right shape for each platform, cover image for Reels and YouTube, collaborator set for collab posts.
- Every status change is logged with the person and time.
- The dashboard becomes the main approval record. Retire the separate approval spreadsheet once it is live, so there is one place to approve.

## Platform connections

### Metrics (Phase 2)

- Albino suggested Windsor.ai to pull the Meta metrics: Instagram account and post insights and Facebook Page insights. Albino confirms whether it also covers YouTube or whether channel and video metrics come through the YouTube Analytics API.
- Jared gives Albino access to the Speaker Island official account so he can connect it. Share that login privately, never in this doc or on the Trello card.
- Some Instagram metrics are missing on accounts under 100 followers, and Meta keeps account-level data for 90 days, so the dashboard saves a copy of the metrics every day to show longer history.

### Publishing (Phase 3, optional)

Jared said posting straight to Instagram would be great if the API allows it, but the team doesn't want to rebuild a posting app like Hootsuite. Until Jared decides, all posting is manual through manual-post mode below. If Phase 3 goes ahead, these points apply:

- Create the Meta app inside Project ICON's own Meta Business portfolio, with Albino added as a developer. Project ICON owns the app, the tokens and the connected accounts.
- The app only serves accounts Project ICON owns or manages. Per Meta's documentation, Standard Access covers that case, so Albino confirms whether full App Review is needed.
- Instagram publishing through the API covers single images, videos, Reels and carousels on professional accounts. Stories are supported for business accounts only.
- Collaborator tagging works on feed images, Reels and carousels, not on Stories.
- Stories with stickers, polls, links or music, and Reels with licensed music, can't be fully published through the API. These stay in manual-post mode.
- Meta caps how many posts an account can publish through the API in 24 hours. Check the account's current usage before each publish.
- Facebook Page posts and Reels publish and schedule through the Pages API. Albino confirms the current permissions.
- YouTube: upload full episodes, trailers and Shorts through the YouTube Data API with title, description, tags, playlist and a scheduled publish time. Albino confirms the daily upload quota covers the posting plan.
- LinkedIn: SOP 08 runs LinkedIn through Pressmaster, and the current sheet plans no LinkedIn posts. LinkedIn posts show on the calendar and in the approval queue only, with publishing left in Pressmaster.

### Manual-post mode

Any post the dashboard doesn't publish itself gets a "Post manually" flag. At the scheduled time the dashboard notifies the planner in Slack with the media download, the caption ready to copy and the tag list. The planner posts it and pastes the live link back, which marks it Live.

## Data to store

- Users.
- Connected accounts and their tokens, stored on the server and encrypted, never in the browser.
- Seasons and cohorts: name and start date.
- Cast members: name, handles per platform, business, season, cohort, episode date.
- Templates and template steps: offset, phase, type, platforms, owner, hook, CTA, goal, source, SOP, placement, mix.
- Cycles: one per cast member or cohort, linking a template to an anchor date.
- Posts: every field in the post editor, plus a locked flag, platform post IDs and live links.
- Media files or Drive links.
- Approvals and status log.
- Daily account metrics and per-post metrics.

## Build phases

### Phase 1: planner and approvals

Home, Cast members, Calendar with the global view, Timeline, Posts log, Post editor, Templates, Seasons and cohorts, Settings, the scheduling rules, the approval rules and the SOP 02 check, all in the Speaker Island branded app design. Import the current sheet data: Glenn Way, the organic cycle and Season 2 reveals. Posting stays manual through Meta Business Suite, YouTube Studio and manual-post mode. Done when Miah and the Marketing Director run one full cast member week in the dashboard without opening the sheet.

### Phase 2: metrics

Connect the Speaker Island official account's metrics (Windsor.ai or the platform APIs), save a daily snapshot, and fill in the Home widgets, the Analytics screen and the cast member cycle report. Done when the SOP 01 step 16 results report fills in by itself at the end of a cast member's cycle.

### Phase 3: auto-publishing (optional)

Only if Jared decides to go ahead. Publish approved posts to Instagram, Facebook and YouTube at their scheduled time, with manual-post mode for anything the API can't do. Show publish errors on Home and in Slack. Done when a full week publishes with no one opening a platform app except for manual-post items.

## Questions for Albino

- Does this live inside the Speaker Island portal you are building, or as a separate app? One login for the team is better.
- How will you bring the founder dashboard's widget layout and the portal's season and cohort structure together in one app?
- Will you pull the metrics through Windsor.ai, as you suggested, or straight from the platform APIs, and does Windsor.ai cover YouTube?
- Your estimate for each phase.
- Which stack and database, and where media is stored.
- If Phase 3 goes ahead: does the Meta app need App Review given it only serves our own accounts, and would you build publishing on the platform APIs or on a scheduling service, and what does each cost?

## Decisions Jared needs to make before the build starts

- Phase 3: keep direct publishing in scope or leave posting manual.
- Feed mix goal: the sheet uses 60% speaker, 30% brand, 10% inspiration. SOP 01 puts inspirational speeches near 5%. Pick one; the dashboard enforces it.
- Cohort 2 start date: the sheet has Jan 4, 2027; SOP 10 has Feb 6 to 7.
- Fridays: the organic cycle leaves Friday empty, and SOP 01 requires a feed post every day.
- Episode day: SOP 01 puts the full episode on Friday, SOP 09 suggests Sunday, and the Glenn Way cycle uses Thursday.
- Confirm Miah holds the Social Media Manager role so the approval chain and tag list are correct.
