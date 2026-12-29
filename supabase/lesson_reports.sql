-- Run once in Supabase > SQL Editor. Keeps a copy of each lesson report you send.
create table if not exists lesson_reports (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  student_name text,
  student_email text not null,
  lesson_date date,
  minutes int,
  rating int,
  summary text not null,
  homework text,
  payment_link text
);
alter table lesson_reports enable row level security;
