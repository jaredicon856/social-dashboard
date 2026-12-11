-- RLS on every social_ table: only signed-in, allowlisted users. No anon access.
do $$
declare t text;
begin
  foreach t in array array[
    'social_allowed_emails','social_seasons','social_cohorts','social_cast_members','social_templates',
    'social_template_steps','social_cycles','social_posts','social_post_platforms','social_media',
    'social_comments','social_hashtag_sets','social_settings'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon', t);
    execute format(
      'create policy %I on %I for all to authenticated using (social_is_allowed()) with check (social_is_allowed())',
      t || '_all', t);
  end loop;
end $$;

-- Status log is append only: read and insert, never update or delete.
alter table social_status_log enable row level security;
revoke all on social_status_log from anon;
revoke update, delete on social_status_log from authenticated;
create policy social_status_log_read on social_status_log
  for select to authenticated using (social_is_allowed());
create policy social_status_log_insert on social_status_log
  for insert to authenticated with check (social_is_allowed());

-- Log every status change and stamp approvals.
create function social_log_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare who text := lower(coalesce(auth.jwt() ->> 'email', 'system'));
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into social_status_log (post_id, from_status, to_status, by_email)
    values (new.id, case when tg_op = 'INSERT' then null else old.status end, new.status, who);
    if new.status = 'Approved' then
      new.approved_by := who; new.approved_at := now();
    elsif new.status in ('Idea','In progress','Ready for approval') then
      new.approved_by := null; new.approved_at := null;
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
-- BEFORE so the approval stamp lands on the row; the log insert needs the row to exist, so use AFTER for insert.
create trigger social_posts_status_before before update on social_posts
  for each row execute function social_log_status();
create function social_log_status_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into social_status_log (post_id, from_status, to_status, by_email)
  values (new.id, null, new.status, lower(coalesce(auth.jwt() ->> 'email', 'system')));
  return new;
end $$;
create trigger social_posts_status_after_insert after insert on social_posts
  for each row execute function social_log_status_insert();
revoke all on function social_log_status() from public, anon;
revoke all on function social_log_status_insert() from public, anon;

-- Private media bucket, reached through signed URLs only.
insert into storage.buckets (id, name, public) values ('social_media', 'social_media', false)
  on conflict (id) do nothing;
create policy social_media_rw on storage.objects for all to authenticated
  using (bucket_id = 'social_media' and social_is_allowed())
  with check (bucket_id = 'social_media' and social_is_allowed());
