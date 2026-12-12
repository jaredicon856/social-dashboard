# Social Dashboard: Phase 1 plan (no code yet)

Status: awaiting approval. Sources: SPEC.md, `data/Speaker_Island_Spotlight_Cycle_Template.xlsx`, Jared/Albino call (Dec 10), Miah's walkthrough video.

Decisions already made by Jared (call + chat):
- Standalone app on `social.speakersisland.com`. Its own Google login. Not part of the portal.
- Everyone is admin. One global login. No role UI in Phase 1.
- Posting stays manual (no Hootsuite-style publisher). Phase 3 is out of scope.

---

## 1. Database schema (all objects prefixed `social_`)

Rules: every table has RLS on, no `anon` access, one access check function. Nothing touches Lucy's existing objects. Changes ship as SQL files in `supabase/migrations/`.

```sql
-- ===== access =====
create table social_allowed_emails (
  email        text primary key check (email = lower(email)),
  display_name text,
  role         text not null default 'admin',          -- parked for later roles
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);

create function social_is_allowed() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from social_allowed_emails
    where email = lower(auth.jwt() ->> 'email') and active
  );
$$;
revoke all on function social_is_allowed() from public, anon;
grant execute on function social_is_allowed() to authenticated;

-- ===== structure =====
create table social_seasons (
  id uuid primary key default gen_random_uuid(),
  name text not null, number int not null unique
);
create table social_cohorts (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references social_seasons on delete cascade,
  name text not null,
  start_date date,
  start_date_confirmed boolean not null default false
);
create table social_cast_members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  business text,
  season_id uuid references social_seasons,
  cohort_id uuid references social_cohorts,
  episode_date date,
  episode_date_confirmed boolean not null default false,
  handles jsonb not null default '{}',                 -- {instagram, facebook, youtube, linkedin}
  created_at timestamptz not null default now()
);

-- ===== templates =====
create table social_templates (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('speaker_cycle','organic_week','cohort_reveal')),
  name text not null,
  config jsonb not null default '{}',                  -- organic: {start_week, repeat_weeks}
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
create table social_template_steps (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references social_templates on delete cascade,
  position int not null,
  step text not null,
  item_kind text not null default 'post' check (item_kind in ('post','task')),
  offset_days int,                                     -- speaker/cohort: days from anchor
  weekday smallint check (weekday between 0 and 6),    -- organic: 0 = Mon
  phase text, post_type text,
  mix text check (mix in ('Speaker','Brand','Inspiration')),
  goal text check (goal in ('Grow','Apply')),
  placement text check (placement in ('Feed','Story','Reshare')),
  platforms text[] not null default '{}',
  owner_text text, hook text, cta text,
  source_footage text, sop_ref text, notes text,
  optional boolean not null default false,             -- e.g. Jason Blair upsell, opt-in per cast member
  repeat_per_member boolean not null default false,    -- cohort reveals: one post per cast member
  calendar_label text
);

-- ===== cycles and posts =====
create table social_cycles (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('cast','cohort','organic')),
  template_id uuid not null references social_templates,
  cast_member_id uuid references social_cast_members on delete cascade,
  cohort_id uuid references social_cohorts on delete cascade,
  anchor_date date not null,                           -- episode date, cohort start, or organic start Monday
  repeat_weeks int,
  created_at timestamptz not null default now()
);
create table social_posts (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid references social_cycles on delete cascade,
  template_step_id uuid references social_template_steps on delete set null,
  cast_member_id uuid references social_cast_members on delete set null,
  cohort_id uuid references social_cohorts on delete set null,
  item_kind text not null default 'post' check (item_kind in ('post','task')),
  title text not null,
  post_type text, phase text,
  mix text check (mix in ('Speaker','Brand','Inspiration')),
  goal text check (goal in ('Grow','Apply')),
  base_placement text check (base_placement in ('Feed','Story','Reshare')), -- from the template
  placement text check (placement in ('Feed','Story','Reshare')),          -- after the Story rule
  placement_auto_moved boolean not null default false,
  scheduled_date date not null,
  scheduled_time time,
  timezone text not null default 'America/Chicago',
  date_locked boolean not null default false,
  status text not null default 'Idea' check (status in
    ('Idea','In progress','Ready for approval','Approved','Scheduled','Live','Done')),
  owner_text text, owner_emails text[] not null default '{}',
  hook text, cta text, source_footage text, sop_ref text, notes text,
  tags text[] not null default '{}', collaborators text[] not null default '{}',
  hashtag_set_id uuid,
  manual_post boolean not null default true,
  live_url text,
  approved_by text, approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on social_posts (scheduled_date);
create index on social_posts (cast_member_id);
create index on social_posts (status);

create table social_post_platforms (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references social_posts on delete cascade,
  platform text not null check (platform in ('instagram','facebook','youtube','linkedin')),
  format text,                                         -- reel, carousel, short, full, story...
  caption text,
  yt_title text, yt_description text, yt_tags text[], yt_playlist text,
  unique (post_id, platform, format)
);
create table social_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references social_posts on delete cascade,
  storage_path text, drive_url text,
  kind text check (kind in ('image','video','cover','other')),
  mime text, bytes bigint, uploaded_by text,
  created_at timestamptz not null default now()
);
create table social_status_log (                       -- append only
  id bigint generated always as identity primary key,
  post_id uuid not null references social_posts on delete cascade,
  from_status text, to_status text not null,
  by_email text not null, reason text,
  at timestamptz not null default now()
);
create table social_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references social_posts on delete cascade,
  by_email text not null, body text not null,
  at timestamptz not null default now()
);
create table social_hashtag_sets (
  id uuid primary key default gen_random_uuid(),
  name text not null, tags text[] not null default '{}'
);
create table social_settings (
  key text primary key, value jsonb not null
);
-- seeded keys: feed_mix_goals {Speaker:60,Brand:30,Inspiration:10},
-- include_stories_in_mix false, standing_tags [...], default_times {...},
-- default_timezone "America/Chicago"
```

### Status log trigger
`social_log_status()` (security definer) writes a `social_status_log` row on every status change and stamps `approved_by/approved_at`. The log has no update or delete policy.

### RLS

```sql
-- on every table above except social_status_log:
alter table social_<t> enable row level security;
create policy social_<t>_all on social_<t>
  for all to authenticated
  using (social_is_allowed()) with check (social_is_allowed());

-- status log: read and insert only
create policy social_status_log_read on social_status_log
  for select to authenticated using (social_is_allowed());
create policy social_status_log_insert on social_status_log
  for insert to authenticated with check (social_is_allowed());

-- storage: private bucket, signed URLs only
insert into storage.buckets (id, name, public) values ('social_media','social_media', false);
create policy social_media_rw on storage.objects for all to authenticated
  using (bucket_id = 'social_media' and social_is_allowed())
  with check (bucket_id = 'social_media' and social_is_allowed());
```

Because every user is an admin, `social_allowed_emails` is writable by any allowlisted user (Settings > Users). The first row (Jared) is inserted by migration.

### Auth note
`auth.users` is shared across the whole Lucy project. A Google sign-in from anyone creates an `auth.users` row, so RLS plus a check in `/auth/callback` (sign out and redirect to `/not-authorized` if the email is not allowlisted) is the real gate. I will also turn off email/password sign-in for this project's auth settings. Check with you first, since the setting is project-wide.

---

## 2. Scheduling engine (pure TypeScript, `src/lib/scheduling/`)

No React, no Supabase, no `Date.now()` inside. Dates are `YYYY-MM-DD` strings so time zones cannot shift a day. `date-fns-tz` only converts a (date, time, tz) triple to an instant. Tested with Vitest.

| Function | Rule |
|---|---|
| `addDays(date, n)` | Calendar-day arithmetic, DST safe |
| `generateCastCycle(steps, episodeDate, cast)` | date = episode + `offset_days`. Skips optional steps unless the cast member opts in. Fills `[Name]` in hook/CTA/title from the cast member. Returns posts and tasks |
| `generateCohortReveals(steps, cohortStart)` | date = cohort start + offset |
| `generateOrganic(steps, startMonday, weeks)` | One post per template row per week on its weekday, for N weeks |
| `applyStoryRule(items, {enabled})` | On any date with a non-task cast-member post, organic `Feed` posts move to `Story` and get `placement_auto_moved = true`. Reshare and Story posts do not change |
| `rescheduleCycle(existing, newAnchor, steps)` | Unlocked posts recompute. Locked posts keep their date. Tasks follow the same rule |
| `resetToTemplate(post, step, anchor)` | Clears the lock and recomputes |
| `moveByHand(post, newDate)` | Sets `date_locked = true` |
| `canTransition(from, to)` | Only forward by one step, or back to `In progress` or `Ready for approval` |
| `onEdit(post, changedFields)` | Editing caption, media, date or tags on `Approved` or `Scheduled` returns `Ready for approval` and clears `approved_*` |
| `preSubmitCheck(post, platforms, media)` | SOP 02 items: caption per platform, required tags, hashtags, media shape per platform, cover for Reels and YouTube, collaborator on collab posts, **no unresolved `[placeholders]`** in hook, CTA or caption. Returns a list of failures |
| `canSchedule(post)` | True only when `Approved` |
| `feedMix(posts, month, goals, {includeStories})` | Percent per mix over Feed posts (plus Stories when the setting is on). Returns actual vs goal |
| `problems(posts, now)` | Post due within 48h and not Approved, Approved post missing media or caption, date with no Feed post |
| `toInstant(date, time, tz)` | Converts with `date-fns-tz`, default `America/Chicago` |

Test cases I will write first:
1. Glenn, episode Dec 17: 16 steps map to Nov 26 through Dec 24, matching the Glenn Way tab to the day. (The Upsell step is correctly absent: it applies to S1 cast only if flagged, see question 6.)
2. Moving the episode date by +3 shifts unlocked posts and leaves a hand-moved post alone.
3. `resetToTemplate` unlocks and snaps back.
4. Dec 14-20 week: Tue, Wed and Sat organic Feed posts become Stories, Mon and Thu stay Stories. With the rule on, Brand feed share drops below 30%. With `includeStories` on, it recovers.
5. Cohort Jan 4 2027: offsets -45 to -1 give Nov 20 through Jan 3.
6. Editing an Approved caption returns the post to Ready for approval.
7. `[Name]` resolves, `[KEYWORD]` and `[episode day]` block submission.
8. DST: a 9am America/Chicago post on a DST change day converts to the right instant.

---

## 3. Routes and screens

| Route | Screen |
|---|---|
| `/login` | Google sign-in button only. No sign-up page |
| `/auth/callback` | Exchanges code, checks the allowlist, redirects |
| `/not-authorized` | Shown when the Google email is not on the list |
| `/` | Home: widgets row (empty until Phase 2), Posting today, Waiting for approval with "Approve week", Problems, Feed mix |
| `/calendar` | FullCalendar month and week, drag to move, filters, status badges |
| `/timeline` | Week bars per cast member phase, cohort reveals, organic rows |
| `/posts` | Posts log and approval queue, bulk actions, CSV export |
| `/posts/[id]` | Post editor as a side panel (intercepting route, opens over any screen) |
| `/cast` | Cast members grouped by season and cohort |
| `/cast/[id]` | Cast member page: launch date, phase checklist, all posts, New post |
| `/cast/new` | Add cast member dialog: name, episode date, creates the cycle |
| `/seasons` and `/seasons/[seasonId]/cohorts/[cohortId]` | Season and cohort page with reveal schedule |
| `/templates` and `/templates/[id]` | Speaker Cycle, Organic weekly, Cohort reveal editors |
| `/settings` | Users (allowlist), standing tags, hashtag sets, mix goals, Stories-count toggle, default times |
| `/api/posts/export` | CSV |
| `/api/media/sign` | Returns signed URLs for private media |
| `/analytics` | Phase 2. Hidden in Phase 1 |

Mutations are Next.js server actions that call the engine and write through the Supabase server client. `robots.txt` disallows all, every page sets `noindex`, and `next.config` adds `X-Robots-Tag: noindex, nofollow`.

Build order after approval: migrations and RLS, engine with tests, seed import, auth, app shell, Calendar and Posts log, Post editor, Cast pages, Home, Timeline, Templates, Settings.

---

## 4. Unclear or contradictory

Things I can't decide for you, with the default I will use if you say nothing.

1. **Feed mix goal.** Sheet 60/30/10, SOP 01 puts inspiration near 5%. Default: 60/30/10, editable in Settings.
2. **Stories in the mix.** Default: feed only. This follows the spec, and the setting you asked for sits next to it.
3. **Episode day.** SOP 01 says Friday, SOP 09 says Sunday, Glenn's tab says Thu Dec 17. Default: Dec 17, flagged "not confirmed" on his page until you confirm.
4. **Cohort 2 start.** Sheet Jan 4 2027, SOP 10 says Feb 6-7. Default: Jan 4, flagged unconfirmed.
5. **Friday.** No organic post, SOP 01 wants a daily feed post. Default: leave empty, Home shows "no feed post" as a problem every Friday. Tell me what Friday should be and I add a template row.
6. **Upsell step.** The template has "Podcast clip from Jason Blair's show" at +5 with a note "Season 1 only: Kenyon, Victoria, Helen, delete this row for others". Glenn's tab dropped it. Resolved: the step is stored as `optional` and generated only for cast members flagged for it. Glenn is not flagged, so his cycle matches his tab (16 items).
7. **Time of day.** The sheet has dates only. The S2 note suggests Wed 12pm or 6pm. Default times per platform and day are a Settings value, empty until you fill them in. Posts without a time show as "all day".
8. **Past-dated posts.** Today is Dec 11. Glenn's -7 posts were due Dec 10. Statuses in the sheet are all "Idea" and you said to ignore them. Default: import everything as Idea. Home will flag the Dec 10 posts as problems. Mark them Done instead?
9. **S2 reveals repeat.** The sheet has one row, "Reveals start posting, one cast member per post" at -14. How many posts and how often? Default: I need the cast count and cadence. Until then, one row.
10. **Status "Live / Done".** The sheet merges them, the spec splits them. Default: spec's seven statuses.
11. **Who counts as a speaker day for the Story rule.** Default: any cast-member post, not tasks. Do cohort reveal posts count too?
12. **Owners.** Sheet owners are free text ("Miah; Paid Ads Lead"). Default: keep as text, plus optional user emails once the allowlist has names.
13. **Tag list.** SOP 02 tags need handles for Reece, Jared, Justin, the Marketing Director, Social Media Manager and each cast member. I don't have the Marketing Director or Paid Ads Lead names or handles.
14. **Allowlist.** I need the email list. Default: only Jared's email until you give me the rest.
15. **LinkedIn.** In the spec's platform list, absent from the sheet. Default: selectable, none planned.
16. **Spec question 1.** Spec asks "inside the portal or separate". Answered: separate.
17. **Auth settings are project-wide.** Turning off email sign-in on the Lucy project affects Lucy's login too. Default: leave email auth alone and rely on the allowlist gate.

## Keys you will need to copy (when I start code)

| Key | Where to find it | Goes in |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > Project Settings > API > Project URL | `.env.local` and Vercel env vars |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable key) | Supabase > Project Settings > API Keys | `.env.local` and Vercel |
| `SUPABASE_SERVICE_ROLE_KEY` (only for the seed import script) | Same page, secret key. Never in the browser. Skip adding it to Vercel | `.env.local` only |
| Google client ID and secret | Google Cloud Console > APIs & Services > Credentials > OAuth client (Web). Redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback` | Supabase > Authentication > Providers > Google. Not in the repo |
| Site URL and redirect URLs | Supabase > Authentication > URL Configuration. Add the Vercel URL, `http://localhost:3000` and later `https://social.speakersisland.com` | Supabase |

Nothing from Vercel needs copying. You paste the three Supabase values into Vercel > project `social-dashboard` > Settings > Environment Variables.

## Round 1 revisions (Dec 12, 2026)

Built from the "Revisions to app round 1" section of the spec and Mia's review.

- Post panel has three tabs. Review shows media, each platform's caption, date and time, tags, hashtags and the SOP 02 check with Approve and Reject (reason required). Edit holds every field. History shows status changes, approvals, rejections and edits.
- Media: several files per post, image and video preview in the app, remove, cover image, Drive link as fallback.
- Edit anything: cast details, cohort start dates, template steps, seasons, cohorts, settings. A database trigger writes every edit to `social_edit_log` (who and when). The activity log is on Settings.
- Status can be moved to any status. Moving forward past Ready for approval always runs the SOP 02 check.
- Hashtag sets live in Settings. The check asks for one only once a set exists.
- Labels and colors (kinds, content type, goal, placement, plan items, phases) are editable in Settings.
- Cohorts display as "Season 2, Cohort 2" everywhere through one helper (`cohortLabel`).
- Templates: step panel scroll fixed, template list order made stable.
- Posts: sort, bulk reject with a reason, bulk reassign owner, bulk move date.
- Slack: "Send to Slack" on approved manual posts. Needs `SLACK_WEBHOOK_URL` in Vercel. A timed ping needs a server-side key and is not built.
