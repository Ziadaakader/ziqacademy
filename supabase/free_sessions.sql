-- Run once in Supabase > SQL Editor. Stores requests for a free session.
create table if not exists free_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text not null,
  subject text,
  year_level text,
  who text,
  message text,
  status text not null default 'new' check (status in ('new','contacted')),
  created_at timestamptz not null default now()
);
alter table free_requests enable row level security;
grant all on free_requests to service_role;

-- Added for Cal.com: the time the student picked. Safe to run more than once.
alter table free_requests add column if not exists booked_start timestamptz;
