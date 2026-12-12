-- A managed list of content types (the purple pill: "Release trailer", "Mini trailer", ...).
-- Posts and template steps keep storing the type's name as text, so nothing else changes shape.
create table if not exists social_content_types (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) > 0),
  created_at timestamptz not null default now()
);
create unique index if not exists social_content_types_name_uq on social_content_types (lower(btrim(name)));

alter table social_content_types enable row level security;
create policy social_content_types_all on social_content_types for all to authenticated
  using (social_is_allowed()) with check (social_is_allowed());

-- Start the list from the names already in use.
insert into social_content_types (name)
select distinct on (lower(btrim(n))) btrim(n) from (
  select post_type as n from social_posts
  union all select post_type from social_template_steps
) s where n is not null and btrim(n) <> ''
order by lower(btrim(n)), btrim(n)
on conflict do nothing;

create trigger social_content_types_edit_log after insert or update or delete on social_content_types
  for each row execute function social_log_edit('content type', 'name');
