insert into social_allowed_emails (email, display_name) values ('admin@projecticon.io', 'Jared')
  on conflict do nothing;

insert into social_settings (key, value) values
  ('feed_mix_goals',          '{"Speaker":60,"Brand":30,"Inspiration":10}'),
  ('include_stories_in_mix',  'false'),
  ('story_rule_enabled',      'true'),
  ('default_timezone',        '"America/Chicago"'),
  ('reveal_weekdays',         '[2]'),
  -- Starting guess from the sheet's note (Wed IG 12pm or 6pm). Edit in Settings.
  ('default_times',           '{"feed":"12:00","story":"18:00","youtube":"17:00","reshare":"18:00"}'),
  ('standing_tags',           '[]')
on conflict (key) do nothing;
