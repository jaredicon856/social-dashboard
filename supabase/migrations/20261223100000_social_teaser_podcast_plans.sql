-- Extra plans per cast member (Teaser Package, Podcast Release) counted from their own anchor date,
-- plus template edits from Miah's Dec 21 and Dec 22 notes.
alter table social_cycles drop constraint if exists social_cycles_kind_check;
alter table social_cycles add constraint social_cycles_kind_check check (kind in ('cast','cohort','organic','extra'));
alter table social_cycles add column if not exists air_date date;  -- Teaser Package: the episode air date

-- Teaser Package: reuse the empty "Teaser Media Kit" template. Dates count from the package send date T.
update social_templates set name = 'Teaser Package', config = '{"anchor":"package_send"}', active = true, updated_at = now()
 where id = 'dfc9348d-cf0b-4f3d-b9b2-4a7f9219a292' and not exists (select 1 from social_template_steps where template_id = 'dfc9348d-cf0b-4f3d-b9b2-4a7f9219a292');

insert into social_template_steps (template_id, position, step, item_kind, offset_days, phase, post_type, mix, goal, placement, platforms, owner_text, calendar_label, notes)
select 'dfc9348d-cf0b-4f3d-b9b2-4a7f9219a292', v.pos, v.step, v.kind, v.off, v.phase, v.ptype, v.mix, v.goal, v.pl, v.plats, v.owner, v.label, v.notes
from (values
 (1, 'Pick 2 to 3 Speaker Station clips that do not give away the signature speech. Send them to Gil for cuts.', 'task', -3, 'Prep', null, null, null, null, '{}'::text[], 'Miah, Gil', null, null),
 (2, 'Build the signature-speech carousel from the strongest lines. Words only.', 'task', -3, 'Prep', null, null, null, null, '{}'::text[], 'Miah', null, null),
 (3, 'Pick the best behind-the-scenes photos and videos.', 'task', -2, 'Prep', null, null, null, null, '{}'::text[], 'Miah', null, null),
 (4, 'Put everything in Event Content > Cast Members > [Name] > Teaser Package. Photos go in BTS Photos.', 'task', -1, 'Prep', null, null, null, null, '{}'::text[], 'Miah', null, null),
 (5, 'Review the package and the email in one pass. Check the air date matches the spotlight.', 'task', -1, 'Approve', null, null, null, null, '{}'::text[], 'Jared', null, null),
 (6, 'Email the folder link with the episode air date, plus a WhatsApp heads-up. The rest of the clips come after the episode airs.', 'post', 0, 'Deliver', 'Teaser package', 'Speaker', 'Grow', 'Feed', '{}'::text[], 'Miah', '[Name] · Teaser package sent', null),
 (7, 'Reshare their post to Instagram and Facebook Stories and comment from the brand account. Nudge them if there is no post by T+3.', 'post', 1, 'Cast shares', 'Teaser reshare', 'Speaker', 'Grow', 'Reshare', '{instagram,facebook}'::text[], 'Miah', '[Name] · Teaser reshare (IG and FB Stories)', 'Nudge the cast member if they have not posted by T+3.'),
 (8, 'Check what they posted. Log reach, shares and feedback.', 'task', 7, 'Review', null, null, null, null, '{}'::text[], 'Miah; Jared reviews', null, null)
) as v(pos, step, kind, off, phase, ptype, mix, goal, pl, plats, owner, label, notes)
where exists (select 1 from social_templates where id = 'dfc9348d-cf0b-4f3d-b9b2-4a7f9219a292' and config->>'anchor' = 'package_send')
  and not exists (select 1 from social_template_steps where template_id = 'dfc9348d-cf0b-4f3d-b9b2-4a7f9219a292');

-- Podcast Release: dates count from the podcast release day P.
insert into social_templates (id, kind, name, config, active)
select '33333333-0000-4000-8000-000000000008', 'speaker_cycle', 'Podcast Release', '{"anchor":"podcast_release","min_gap_days":5}', true
where not exists (select 1 from social_templates where id = '33333333-0000-4000-8000-000000000008');

insert into social_template_steps (template_id, position, step, item_kind, offset_days, phase, post_type, mix, goal, placement, platforms, owner_text, calendar_label, notes)
select '33333333-0000-4000-8000-000000000008', v.pos, v.step, v.kind, v.off, v.phase, v.ptype, v.mix, v.goal, v.pl, v.plats, v.owner, v.label, v.notes
from (values
 (1, 'Confirm the date with Jason Blair''s team. Get the full episode and the clips.', 'task', -10, 'Prep', null, null, null, null, '{}'::text[], 'Miah', null, null),
 (2, 'Draft every post: copy, tags, hashtags and goal.', 'task', -7, 'Prep', null, null, null, null, '{}'::text[], 'Miah', null, null),
 (3, 'Approve the batch.', 'task', -5, 'Approve', null, null, null, null, '{}'::text[], 'Marketing Director (backup: Jared)', null, null),
 (4, 'Schedule the approved posts only.', 'task', -4, 'Prep', null, null, null, null, '{}'::text[], 'Miah', null, null),
 (5, 'Podcast teaser clip. Collab post with the cast member.', 'post', -2, 'Pre-release', 'Podcast teaser clip', 'Speaker', 'Grow', 'Reshare', '{instagram,facebook,youtube}'::text[], 'Miah', '[Name] · Podcast teaser clip (IG Reel, FB, YouTube Short)', 'Collab post with the cast member.'),
 (6, 'Story teaser: "Tomorrow: [Name]".', 'post', -1, 'Pre-release', 'Podcast Story teaser', 'Speaker', 'Grow', 'Story', '{instagram,facebook}'::text[], 'Miah', '[Name] · Podcast Story teaser (IG Story, FB Story)', null),
 (7, 'Full podcast on YouTube. Launch Reel on Instagram and Facebook.', 'post', 0, 'Release', 'Podcast release', 'Speaker', 'Apply', 'Feed', '{instagram,facebook,youtube}'::text[], 'Miah', '[Name] · Podcast release (YouTube full; IG, FB launch Reel)', null),
 (8, 'Podcast clip.', 'post', 2, 'Post-release', 'Podcast clip', 'Speaker', 'Grow', 'Feed', '{instagram,facebook,youtube}'::text[], 'Miah', '[Name] · Podcast clip (IG Reel, FB, YouTube Short)', null),
 (9, 'Quote carousel.', 'post', 4, 'Post-release', 'Podcast quote carousel', 'Speaker', 'Grow', 'Feed', '{instagram,facebook}'::text[], 'Miah', '[Name] · Podcast quote carousel (IG, FB)', null),
 (10, 'Record views, followers gained and clicks.', 'task', 7, 'Review', null, null, null, null, '{}'::text[], 'Miah', null, null)
) as v(pos, step, kind, off, phase, ptype, mix, goal, pl, plats, owner, label, notes)
where not exists (select 1 from social_template_steps where template_id = '33333333-0000-4000-8000-000000000008');

insert into social_content_types (name) values ('Teaser package'), ('Teaser reshare'), ('Podcast teaser clip'), ('Podcast Story teaser'), ('Podcast release'), ('Podcast clip'), ('Podcast quote carousel'), ('Cast carousel'), ('Cast clip')
on conflict do nothing;

-- Speaker Cycle: point the podcast clip step at the Podcast Release template.
update social_template_steps set notes = coalesce(notes || ' ', '') || 'If the podcast has its own release date, use the Podcast Release template instead.'
 where id = '44444444-0000-4000-8000-000000000014' and (notes is null or notes not ilike '%Podcast Release template%');

-- Organic Weekly Content: Thursday becomes a cast carousel, Friday gets a cast clip.
update social_template_steps set
  step = 'Cast carousel: one cast member''s station answers, or a quote carousel with one line each from 3 to 5 cast members.',
  post_type = 'Cast carousel', mix = 'Speaker', placement = 'Feed', platforms = '{instagram,facebook}',
  calendar_label = 'Cast carousel (IG carousel, FB)',
  notes = 'Aired episodes only. Nobody two weeks in a row. Collab post. Moves to Stories on spotlight days.'
 where id = '44444444-0000-4000-8000-000000000028' and post_type = 'BTS';

insert into social_template_steps (template_id, position, step, item_kind, weekday, post_type, mix, goal, placement, platforms, owner_text, calendar_label, notes)
select '33333333-0000-4000-8000-000000000006', 7, 'Cast clip: a station answer or a moment from a spotlight episode.', 'post', 4, 'Cast clip', 'Speaker', 'Grow', 'Feed', '{instagram,facebook,youtube}', 'Miah', 'Cast clip (IG Reel, FB, YouTube Short)',
  'Aired episodes only. Nobody two weeks in a row. Collab post. Moves to Stories on spotlight days.'
where not exists (select 1 from social_template_steps where template_id = '33333333-0000-4000-8000-000000000006' and weekday = 4);

-- Cast Reveal: say what the cast member should do with the post.
update social_template_steps set step = 'Send the cast member the "I''m going to be on Speaker Island" post to share. Ask them to tag us.'
 where template_id = '33333333-0000-4000-8000-000000000007' and step like 'Cast Reveal Template Created and Sent%';
