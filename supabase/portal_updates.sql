-- Run after schema.sql and existing migrations, for both new and existing projects.
begin;
alter table public.bookings add column if not exists subject text;
-- Deliberately no backfill from payment dates or reports lacking a booking ID.
alter table public.bookings add column if not exists completed_at timestamptz;
alter table public.bookings alter column tutor_id drop not null;
alter table public.bookings drop constraint if exists bookings_tutor_id_fkey;
alter table public.bookings add constraint bookings_tutor_id_fkey
  foreign key (tutor_id) references public.tutors(id) on delete set null;
create index if not exists bookings_completed_idx on public.bookings(tutor_id) where completed_at is not null;

create table if not exists public.tutor_changes (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null references public.tutors(id) on delete cascade,
  kind text not null check (kind in ('scores','subjects')),
  ib_score numeric(5,2) check (ib_score between 24 and 45 and ib_score*4 = floor(ib_score*4)),
  atar_equivalent numeric(5,2) check (atar_equivalent between 0 and 99.95),
  subjects text[],
  created_at timestamptz not null default now(),
  unique(tutor_id, kind),
  check ((kind='scores' and subjects is null) or
         (kind='subjects' and subjects is not null and cardinality(subjects) between 1 and 40))
);
alter table public.tutor_changes enable row level security;
revoke all on public.tutor_changes from public, anon, authenticated;
grant all on public.tutor_changes to service_role;

-- Consume exactly the displayed request. A stale review cannot apply a newer one.
create or replace function public.review_tutor_change(request_id uuid, approve boolean)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare r public.tutor_changes%rowtype;
begin
  delete from public.tutor_changes where id=request_id returning * into r;
  if not found then return false; end if;
  if approve then
    if r.kind='scores' then
      update public.tutors set ib_score=r.ib_score, atar_equivalent=r.atar_equivalent where id=r.tutor_id;
    else
      update public.tutors set subjects=r.subjects where id=r.tutor_id;
    end if;
  end if;
  return true;
end;
$$;

-- Lock before checking the transition so concurrent verification sends one welcome.
create or replace function public.verify_tutor(profile_id uuid, expiry_date date, rate integer)
returns table(recipient text, first_verification boolean)
language plpgsql security invoker set search_path = '' as $$
declare previous text;
begin
  select wwcc_status into previous from public.tutors where id=profile_id for update;
  if not found or expiry_date is null or expiry_date < current_date or rate is null or rate not between 1000 and 50000 then
    raise exception 'Invalid verification';
  end if;
  update public.tutor_private set wwcc_expiry=expiry_date, wwcc_checked_at=now()
    where tutor_id=profile_id returning email into recipient;
  if not found then raise exception 'Missing tutor details'; end if;
  first_verification := previous <> 'verified';
  -- Publish on approval only. Later rate or expiry edits respect the tutor's availability.
  update public.tutors
    set wwcc_status='verified',
        visible=case when first_verification then true else visible end,
        rate_cents_per_hour=rate
    where id=profile_id;
  return next;
end;
$$;
revoke execute on function public.review_tutor_change(uuid,boolean), public.verify_tutor(uuid,date,integer) from public, anon, authenticated;
grant execute on function public.review_tutor_change(uuid,boolean), public.verify_tutor(uuid,date,integer) to service_role;
commit;
