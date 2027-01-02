-- Run this once in the Supabase SQL editor.
-- Lets a tutor ask to change their IB score or notional ATAR. The public profile only changes when you approve it in admin.
create table if not exists tutor_score_requests (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null references tutors(id) on delete cascade,
  ib_score numeric(5,2),
  atar numeric(5,2),
  status text not null default 'pending' check (status in ('pending','approved','declined')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
alter table tutor_score_requests enable row level security;
grant all on tutor_score_requests to service_role;

-- The notional ATAR column already exists from schema.sql. This is only here for projects that were set up without it.
alter table tutors add column if not exists atar_equivalent numeric(5,2);
