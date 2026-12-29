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

-- Added later: keep the exact email and who it went to, so you can open it from Recent reports. Safe to run twice.
alter table lesson_reports add column if not exists email_html text;
alter table lesson_reports add column if not exists sent_to text;

-- Payment tracking: when they paid through the link, and reminders. Safe to run twice.
alter table lesson_reports add column if not exists payment_title text;
alter table lesson_reports add column if not exists payment_amount text;
alter table lesson_reports add column if not exists paid_at timestamptz;
alter table lesson_reports add column if not exists paid_amount text;
alter table lesson_reports add column if not exists paid_by text;
alter table lesson_reports add column if not exists reminded_at timestamptz;
alter table lesson_reports add column if not exists remind_count int default 0;
