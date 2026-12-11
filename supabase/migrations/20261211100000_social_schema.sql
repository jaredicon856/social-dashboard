-- Social dashboard schema. Every object is prefixed social_. Does not touch any other table.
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
