-- Run once in Supabase > SQL Editor (needed for the Cal.com booking time).
alter table free_requests add column if not exists booked_start timestamptz;
-- Lets a student say none of the calendar times suit them.
alter table free_requests add column if not exists no_time boolean default false;
