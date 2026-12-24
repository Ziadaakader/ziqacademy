-- Run after schema.sql. Edit the [BRACKETS] first.
-- The tutor stays hidden until you verify their WWCC on /admin.

with t as (
  insert into tutors (slug, name, headline, bio, school, ib_score, atar_equivalent, subjects, rate_cents_per_hour, offers_online, areas)
  values (
    'ziad',
    'Ziad',
    'IB graduate, Australian International Academy',
    'I am a graduate of Australian International Academy, an IB school, where I studied the subjects I now teach. The most important thing in a tutoring session is a safe place to learn. I answer every question, including the simple ones, because a solid foundation makes the hard questions easier.',
    'Australian International Academy',
    null,   -- set your IB score when results are out, for example 45
    null,   -- set your ATAR equivalent, for example 99.95
    array['IB Biology SL','IB Chemistry HL','IB Mathematics AA SL','IB Business Management SL'],
    7000,   -- price per hour in cents: 7000 = $70.00. Change to your price.
    true,
    'Glenroy, Coburg, Hadfield'
  )
  returning id
)
insert into tutor_private (tutor_id, email, wwcc_number, wwcc_expiry)
select id, '[YOUR EMAIL]', '[YOUR WWCC NUMBER]', null from t;
