-- Kalender: pro Termin markieren, ob es danach kurz nach Hause geht (Reiseblöcke auf /kalender).
-- Run in Supabase SQL Editor. Assumes 025_kalender_events.sql.
-- 035_kalender_home_after.sql

alter table public.kalender_events
  add column if not exists home_after boolean not null default false;

-- Startwerte Saison 2027: nach Südafrika, nach Indien und nach Kairo geht es nach Hause.
-- Jeweils der letzte Termin des Blocks (vor Mai 2027). Fehlt ein Block noch, passiert nichts.
update public.kalender_events set home_after = true
where id = (
  select id from public.kalender_events
  where start_date < date '2027-05-01'
    and (country ilike '%südafrika%' or country ilike '%south africa%')
  order by start_date desc limit 1
);

update public.kalender_events set home_after = true
where id = (
  select id from public.kalender_events
  where start_date < date '2027-05-01'
    and (country ilike '%indien%' or country ilike '%india%')
  order by start_date desc limit 1
);

update public.kalender_events set home_after = true
where id = (
  select id from public.kalender_events
  where start_date < date '2027-05-01'
    and (location ilike '%cairo%' or location ilike '%kairo%' or country ilike '%ägypten%' or country ilike '%egypt%')
  order by start_date desc limit 1
);
