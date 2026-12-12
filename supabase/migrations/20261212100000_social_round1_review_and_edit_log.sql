-- Round 1 revisions: reject with a reason, an edit log for every record, hashtag set link.
-- Every object is prefixed social_. Does not touch any other table.

-- ===== rejection =====
alter table social_posts
  add column if not exists rejection_reason text,
  add column if not exists rejected_by text,
  add column if not exists rejected_at timestamptz;

alter table social_posts
  add constraint social_posts_hashtag_set_fk
  foreign key (hashtag_set_id) references social_hashtag_sets (id) on delete set null;

-- Status log: carry the reason, and clear the rejection note once the post is resubmitted or approved.
create or replace function social_log_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  who text := lower(coalesce(auth.jwt() ->> 'email', 'system'));
  why text := nullif(current_setting('social.reason', true), '');
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into social_status_log (post_id, from_status, to_status, by_email, reason)
    values (new.id, case when tg_op = 'INSERT' then null else old.status end, new.status, who, why);
    if new.status = 'Approved' then
      new.approved_by := who; new.approved_at := now();
      new.rejection_reason := null; new.rejected_by := null; new.rejected_at := null;
    elsif new.status = 'Ready for approval' then
      new.approved_by := null; new.approved_at := null;
      new.rejection_reason := null; new.rejected_by := null; new.rejected_at := null;
    elsif new.status in ('Idea','In progress') then
      new.approved_by := null; new.approved_at := null;
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

-- Reject one or more posts. A reason is required. Runs in one transaction so the reason lands in the log.
create or replace function social_reject_posts(ids uuid[], reason text) returns int
language plpgsql security definer set search_path = public as $$
declare
  n int;
  who text := lower(coalesce(auth.jwt() ->> 'email', 'system'));
  why text := btrim(coalesce(reason, ''));
begin
  if not social_is_allowed() then raise exception 'Not allowed.'; end if;
  if why = '' then raise exception 'Give a reason so the planner knows what to fix.'; end if;
  perform set_config('social.reason', why, true);
  update social_posts
     set status = 'In progress', rejection_reason = why, rejected_by = who, rejected_at = now()
   where id = any(ids) and status in ('Ready for approval', 'Approved');
  get diagnostics n = row_count;
  perform set_config('social.reason', '', true);
  return n;
end $$;
revoke all on function social_reject_posts(uuid[], text) from public, anon;
grant execute on function social_reject_posts(uuid[], text) to authenticated;

-- ===== edit log (append only) =====
create table social_edit_log (
  id bigint generated always as identity primary key,
  entity text not null,
  entity_id text,
  label text,
  action text not null default 'edit',
  field text,
  old_value text,
  new_value text,
  by_email text not null,
  at timestamptz not null default now()
);
create index social_edit_log_at_idx on social_edit_log (at desc);
create index social_edit_log_entity_idx on social_edit_log (entity_id, at desc);
alter table social_edit_log enable row level security;
revoke all on social_edit_log from anon;
revoke insert, update, delete on social_edit_log from authenticated;
create policy social_edit_log_read on social_edit_log
  for select to authenticated using (social_is_allowed());

-- One trigger function for every editable table. tg_argv: entity name, label column, id column.
create or replace function social_log_edit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  who text := lower(coalesce(auth.jwt() ->> 'email', 'system'));
  ent text := tg_argv[0];
  labcol text := tg_argv[1];
  idcol text := coalesce(tg_argv[2], 'id');
  o jsonb; n jsonb; k text; eid text; lab text;
begin
  if tg_op = 'UPDATE' then
    o := to_jsonb(old); n := to_jsonb(new);
    eid := n ->> idcol; lab := n ->> labcol;
    for k in select key from jsonb_each(n) loop
      if k in ('updated_at', 'created_at') then continue; end if;
      if ent = 'post' and tg_table_name = 'social_posts'
         and k in ('status','approved_by','approved_at','rejection_reason','rejected_by','rejected_at','placement','placement_auto_moved') then continue; end if;
      if o -> k is distinct from n -> k then
        insert into social_edit_log (entity, entity_id, label, action, field, old_value, new_value, by_email)
        values (ent, eid, lab, 'edit', k, left(o ->> k, 500), left(n ->> k, 500), who);
      end if;
    end loop;
    return new;
  elsif tg_op = 'INSERT' then
    n := to_jsonb(new);
    insert into social_edit_log (entity, entity_id, label, action, by_email)
    values (ent, n ->> idcol, n ->> labcol, 'created', who);
    return new;
  else
    o := to_jsonb(old);
    insert into social_edit_log (entity, entity_id, label, action, by_email)
    values (ent, o ->> idcol, o ->> labcol, 'deleted', who);
    return old;
  end if;
end $$;
revoke all on function social_log_edit() from public, anon, authenticated;

-- Updates on posts and captions. Generated posts are not logged one by one.
create trigger social_posts_edit_log after update on social_posts
  for each row execute function social_log_edit('post', 'title');
create trigger social_platforms_edit_log after update on social_post_platforms
  for each row execute function social_log_edit('post', 'platform', 'post_id');
create trigger social_media_edit_log after insert or delete on social_media
  for each row execute function social_log_edit('post file', 'kind', 'post_id');
create trigger social_cast_edit_log after insert or update or delete on social_cast_members
  for each row execute function social_log_edit('cast member', 'name');
create trigger social_seasons_edit_log after insert or update or delete on social_seasons
  for each row execute function social_log_edit('season', 'name');
create trigger social_cohorts_edit_log after insert or update or delete on social_cohorts
  for each row execute function social_log_edit('cohort', 'name');
create trigger social_templates_edit_log after insert or update or delete on social_templates
  for each row execute function social_log_edit('template', 'name');
create trigger social_steps_edit_log after insert or update or delete on social_template_steps
  for each row execute function social_log_edit('template step', 'step');
create trigger social_hashtags_edit_log after insert or update or delete on social_hashtag_sets
  for each row execute function social_log_edit('hashtag set', 'name');
create trigger social_settings_edit_log after insert or update on social_settings
  for each row execute function social_log_edit('setting', 'key', 'key');
