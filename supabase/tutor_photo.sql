-- Run this once in the Supabase SQL editor (before uploading the new site code).
-- Lets each tutor have a profile picture.
alter table tutors add column if not exists photo_url text;
