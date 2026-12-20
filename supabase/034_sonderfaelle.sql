-- 034_sonderfaelle.sql
-- Setzt 033 voraus. Mehrfach ausführbar.
--
-- Sonderfälle bei Gönnern, ohne dass die Matrix verfälscht wird:
-- 1. goenner_payments.year ist neu die SAISON, für die eine Zahlung gilt (bisher fest = Jahr des Zahlungsdatums).
--    Beispiel: im Dezember 2026 bezahlt, gilt für 2027. Ohne Angabe bleibt es das Jahr des Zahlungsdatums.
-- 2. goenner_amount_changes: «ab 2027 gebe ich 1000». Der Betrag gilt ab diesem Jahr, frühere Jahre bleiben unverändert.
--    (Startet jemand erst später, wird «Mitglied seit» auf den 1. Januar dieses Jahres gesetzt; dafür braucht es nichts Neues.)
-- 3. invoice_events.paid_on: Zahlungsdatum einer bezahlten Rechnung, damit sie im Budget im richtigen Jahr steht.
--
-- Ausführen: Supabase → SQL Editor → ganzes Skript einfügen → Run.

-- ---------------------------------------------------------------------------
-- 1. Saison einer Zahlung frei setzbar
-- ---------------------------------------------------------------------------
alter table public.goenner_payments alter column year drop expression if exists;

create or replace function public.goenner_payments_default_season()
returns trigger
language plpgsql
as $$
begin
  if new.year is null then
    new.year := extract(year from new.paid_on)::int;
  end if;
  return new;
end;
$$;

drop trigger if exists goenner_payments_default_season on public.goenner_payments;
create trigger goenner_payments_default_season
  before insert or update on public.goenner_payments
  for each row execute function public.goenner_payments_default_season();

-- ---------------------------------------------------------------------------
-- 2. Betragswechsel ab einem Jahr
-- ---------------------------------------------------------------------------
create table if not exists public.goenner_amount_changes (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.goenner_members (id) on delete cascade,
  from_year int not null check (from_year between 2020 and 2100),
  amount_chf numeric(10, 2) not null check (amount_chf >= 0 and amount_chf <= 1000000),
  note text,
  created_at timestamptz not null default now(),
  unique (member_id, from_year)
);

create index if not exists goenner_amount_changes_member_idx on public.goenner_amount_changes (member_id, from_year);

alter table public.goenner_amount_changes enable row level security;

drop policy if exists goenner_amount_changes_admin_all on public.goenner_amount_changes;
create policy goenner_amount_changes_admin_all on public.goenner_amount_changes for all
  using (exists (select 1 from public.admin_users u where u.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users u where u.user_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- 3. Zahlungsdatum im Rechnungsverlauf
-- ---------------------------------------------------------------------------
alter table public.invoice_events add column if not exists paid_on date;
update public.invoice_events set paid_on = created_at::date where kind = 'zahlung' and paid_on is null;
