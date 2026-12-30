-- Run once in Supabase > SQL Editor. Remembers which unfinished free-session requests you were emailed about and reminded.
alter table free_requests add column if not exists unfinished_alerted_at timestamptz;
alter table free_requests add column if not exists unfinished_reminded_at timestamptz;
