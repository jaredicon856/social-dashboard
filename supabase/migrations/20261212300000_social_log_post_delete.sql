-- Deleting a post is now possible, so record who did it. Cascaded files are logged by their own trigger.
create trigger social_posts_delete_log after delete on social_posts
  for each row execute function social_log_edit('post', 'title');
