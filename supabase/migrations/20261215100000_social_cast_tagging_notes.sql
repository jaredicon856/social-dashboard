-- Who to tag and which account is the personal one. Shown on the cast page. Edits are logged by the existing cast trigger.
alter table social_cast_members add column if not exists tagging_notes text;
