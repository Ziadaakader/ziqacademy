-- Run this once in Supabase: SQL Editor > New query > paste > Run.
create table if not exists site_content (
  key text primary key,
  draft jsonb,
  published jsonb,
  updated_at timestamptz not null default now()
);
alter table site_content enable row level security;
grant all on table site_content to service_role;
