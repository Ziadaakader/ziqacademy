-- Apply after schema.sql (or free_sessions.sql). Existing enquiries remain unassigned.
begin;
alter table public.free_requests
  add column if not exists preferred_tutor_id uuid references public.tutors(id) on delete set null,
  add column if not exists preferred_tutor_name text;
-- Keep the requested display name as historical context, never as proof of assignment.
create index if not exists free_requests_preferred_tutor_idx
  on public.free_requests(preferred_tutor_id) where preferred_tutor_id is not null;
commit;
