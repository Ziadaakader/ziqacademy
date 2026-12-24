-- Run once in Supabase > SQL Editor. Lets IB scores have decimals (44.75) and ATAR keep 2 decimals.
alter table tutors drop constraint if exists tutors_ib_score_check;
alter table tutors alter column ib_score type numeric(5,2);
alter table tutors add constraint tutors_ib_score_check
  check (ib_score between 24 and 45 and (ib_score*4) = floor(ib_score*4));
alter table tutors alter column atar_equivalent type numeric(5,2);
-- Then set your own row, e.g.:
-- update tutors set ib_score = 44.75, atar_equivalent = 99.8 where name ilike '%ziad%';
