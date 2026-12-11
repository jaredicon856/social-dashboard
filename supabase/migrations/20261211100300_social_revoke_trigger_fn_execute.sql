-- Trigger functions never need to be callable over RPC.
revoke execute on function social_log_status() from authenticated;
revoke execute on function social_log_status_insert() from authenticated;
