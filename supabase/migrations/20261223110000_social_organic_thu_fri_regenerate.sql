-- Apply the new Thursday (cast carousel) and Friday (cast clip) steps to organic weeks from Dec 24 on.
-- Only untouched Thursday posts change. Posts already worked on keep their content.
with st as (select * from social_template_steps where id = '44444444-0000-4000-8000-000000000028')
update social_posts p set
  title = st.calendar_label, post_type = st.post_type, mix = st.mix, base_placement = st.placement, placement = st.placement,
  placement_auto_moved = false, scheduled_time = '12:00', notes = st.notes, owner_text = st.owner_text
from st
where p.template_step_id = st.id and p.scheduled_date >= '2026-12-24' and p.status = 'Idea' and not p.date_locked
  and p.title like 'BTS · Team BTS%';

delete from social_post_platforms where post_id in (select id from social_posts where template_step_id = '44444444-0000-4000-8000-000000000028' and post_type = 'Cast carousel' and scheduled_date >= '2026-12-24' and status = 'Idea') and platform = 'youtube';

with c as (select id, anchor_date, repeat_weeks from social_cycles where kind = 'organic' and id = '66666666-0000-4000-8000-000000000091'),
 st as (select * from social_template_steps where template_id = '33333333-0000-4000-8000-000000000006' and weekday = 4),
 days as (select c.id cycle_id, (c.anchor_date + (w * 7 + 4)) d from c, generate_series(0, 25) w),
 ins as (
  insert into social_posts (cycle_id, template_step_id, item_kind, title, post_type, mix, goal, base_placement, placement, scheduled_date, scheduled_time, owner_text, notes)
  select days.cycle_id, st.id, 'post', st.calendar_label, st.post_type, st.mix, st.goal, st.placement, st.placement, days.d, '12:00', st.owner_text, st.notes
  from days, st
  where days.d >= '2026-12-24' and not exists (select 1 from social_posts x where x.cycle_id = days.cycle_id and x.template_step_id = st.id and x.scheduled_date = days.d)
  returning id)
insert into social_post_platforms (post_id, platform)
select ins.id, pl from ins, unnest(array['instagram','facebook','youtube']) pl;

-- Story rule: organic Feed posts move to Story on days a cast post goes out.
update social_posts p set placement = 'Story', placement_auto_moved = true
where p.cycle_id = '66666666-0000-4000-8000-000000000091' and p.base_placement = 'Feed' and p.scheduled_date >= '2026-12-24'
  and p.template_step_id in ('44444444-0000-4000-8000-000000000028', (select id from social_template_steps where template_id = '33333333-0000-4000-8000-000000000006' and weekday = 4))
  and exists (select 1 from social_posts s join social_cycles sc on sc.id = s.cycle_id where sc.kind in ('cast','extra') and s.item_kind = 'post' and s.scheduled_date = p.scheduled_date);
