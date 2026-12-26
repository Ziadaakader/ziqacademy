-- Run this once in the Supabase SQL editor.

create extension if not exists pgcrypto;

create table if not exists tutors (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  headline text,
  bio text,
  school text,
  ib_score numeric(5,2) check (ib_score between 24 and 45 and ib_score*4 = floor(ib_score*4)),
  atar_equivalent numeric(5,2),
  subjects text[] not null default '{}',
  rate_cents_per_hour int not null check (rate_cents_per_hour > 0),
  offers_online boolean not null default true,
  areas text,
  wwcc_status text not null default 'pending' check (wwcc_status in ('pending','verified','rejected')),
  visible boolean not null default false,
  created_at timestamptz not null default now()
);

-- Private details live in their own table and are never sent to the public site.
create table if not exists tutor_private (
  tutor_id uuid primary key references tutors(id) on delete cascade,
  email text,
  wwcc_number text,
  wwcc_expiry date,
  wwcc_checked_at timestamptz
);

create table if not exists bookings (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null references tutors(id),
  student_name text not null,
  student_email text not null,
  minutes int not null check (minutes in (30, 60, 90)),
  amount_cents int not null check (amount_cents > 0),
  status text not null default 'pending' check (status in ('pending','paid','cancelled')),
  stripe_session_id text unique,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

-- Row level security on, with no policies: the public (anon) key can read nothing.
-- The app only touches these tables on the server, using the service role key.
alter table tutors enable row level security;
alter table tutor_private enable row level security;
alter table bookings enable row level security;

-- Newer Supabase projects don't grant API roles access to new tables by default.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;

-- Free session requests (also in free_sessions.sql for projects that already exist)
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
