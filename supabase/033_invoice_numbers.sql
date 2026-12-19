-- 033_invoice_numbers.sql
-- Setzt 032 (invoices, invoice_events) voraus.
--
-- 1. Rechnungsnummern: ein einziger Zähler für alle Rechnungen (Gönner, Sponsoren, freie Rechnungen).
--    Format RE-<Jahr>-<laufende Nummer>, z. B. RE-2026-0001, RE-2026-0002, RE-2027-0003 …
--    Die laufende Nummer zählt immer weiter, auch über den Jahreswechsel; keine Nummer wird doppelt vergeben.
-- 2. Kundennummern: jeder Kontakt (Gönner, Sponsor, Partner, Rechnungskontakt) hat eine eigene, feste Nummer ab 1001.
-- 3. invoices.season / invoices.inquiry_id: Gönner-Jahresrechnung pro Kontakt und Saison genau einmal.
--    Wer die Rechnung erneut herunterlädt, bekommt dieselbe Nummer statt einer neuen.
--
-- Ausführen: Supabase → SQL Editor → ganzes Skript einfügen → Run. Mehrfach ausführbar.

-- ---------------------------------------------------------------------------
-- 1. Rechnungsnummern
-- ---------------------------------------------------------------------------
create sequence if not exists public.invoice_no_seq start 1 minvalue 1;

-- Falls schon Rechnungen mit RE-Nummer existieren: Zähler dahinter setzen
do $$
declare
  last_no bigint;
begin
  select max((regexp_match(number, '^RE-\d{4}-(\d+)$'))[1]::bigint) into last_no from public.invoices;
  if last_no is not null then
    perform setval('public.invoice_no_seq', last_no, true);
  end if;
end $$;

-- Nur Admins (Login) und der Server (Service-Role) dürfen Nummern ziehen.
create or replace function public.next_invoice_number()
returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role'
     and not exists (select 1 from public.admin_users u where u.user_id = auth.uid()) then
    raise exception 'not allowed';
  end if;
  return 'RE-' || extract(year from (now() at time zone 'Europe/Zurich'))::int || '-' || lpad(nextval('public.invoice_no_seq')::text, 4, '0');
end;
$$;

-- Vorschau der nächsten Nummer, ohne sie zu verbrauchen
create or replace function public.peek_invoice_number()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  nxt bigint;
begin
  if coalesce(auth.role(), '') <> 'service_role'
     and not exists (select 1 from public.admin_users u where u.user_id = auth.uid()) then
    raise exception 'not allowed';
  end if;
  select case when is_called then last_value + 1 else last_value end into nxt from public.invoice_no_seq;
  return 'RE-' || extract(year from (now() at time zone 'Europe/Zurich'))::int || '-' || lpad(nxt::text, 4, '0');
end;
$$;

revoke all on function public.next_invoice_number() from public, anon;
revoke all on function public.peek_invoice_number() from public, anon;
grant execute on function public.next_invoice_number() to authenticated, service_role;
grant execute on function public.peek_invoice_number() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Kundennummern (gemeinsamer Zähler für Gönner-Kontakte und Rechnungskontakte)
-- ---------------------------------------------------------------------------
create sequence if not exists public.customer_no_seq start 1001 minvalue 1001;

alter table public.goenner_members add column if not exists customer_no int;
alter table public.rechnungskontakte add column if not exists customer_no int;

-- Bestehende Kontakte nummerieren: Gönner nach Eintritt, danach Rechnungskontakte nach Erfassung
do $$
declare
  base int;
begin
  select greatest(1000, coalesce(max(n), 1000)) into base from (
    select max(customer_no) n from public.goenner_members
    union all select max(customer_no) from public.rechnungskontakte
  ) t;

  with o as (
    select id, row_number() over (order by coalesce(member_since, created_at::date), created_at, name) rn
    from public.goenner_members where customer_no is null
  )
  update public.goenner_members m set customer_no = base + o.rn from o where m.id = o.id;

  select greatest(1000, coalesce(max(n), 1000)) into base from (
    select max(customer_no) n from public.goenner_members
    union all select max(customer_no) from public.rechnungskontakte
  ) t;

  with o as (
    select id, row_number() over (order by created_at, name) rn
    from public.rechnungskontakte where customer_no is null
  )
  update public.rechnungskontakte c set customer_no = base + o.rn from o where c.id = o.id;

  select greatest(1000, coalesce(max(n), 1000)) into base from (
    select max(customer_no) n from public.goenner_members
    union all select max(customer_no) from public.rechnungskontakte
  ) t;
  perform setval('public.customer_no_seq', base, true);
end $$;

alter table public.goenner_members alter column customer_no set default nextval('public.customer_no_seq');
alter table public.rechnungskontakte alter column customer_no set default nextval('public.customer_no_seq');
alter table public.goenner_members alter column customer_no set not null;
alter table public.rechnungskontakte alter column customer_no set not null;

create unique index if not exists goenner_members_customer_no_key on public.goenner_members (customer_no);
create unique index if not exists rechnungskontakte_customer_no_key on public.rechnungskontakte (customer_no);

-- ---------------------------------------------------------------------------
-- 3. Gönner-Jahresrechnung: pro Kontakt und Saison höchstens eine gültige Rechnung
-- ---------------------------------------------------------------------------
alter table public.invoices add column if not exists season int check (season is null or season between 2020 and 2100);
alter table public.invoices add column if not exists inquiry_id uuid references public.goenner_inquiries (id) on delete set null;

create unique index if not exists invoices_member_season_key
  on public.invoices (member_id, season)
  where season is not null and member_id is not null and status <> 'storniert';
create index if not exists invoices_inquiry_idx on public.invoices (inquiry_id);
