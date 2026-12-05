-- 032: Rechnungen mit Verlauf (Finanz-Oberfläche, Schritt 1 des Konzepts «zwei Oberflächen»)
-- ENTWURF: noch NICHT angewendet. Erst nach Mauros Freigabe im Supabase SQL Editor ausführen.
--
-- invoices        jede erstellte Rechnung (Gönner oder freier Rechnungskontakt), mit Fälligkeit und Status
-- invoice_events  Verlauf: erstellt, versendet, erinnert, gemahnt, bezahlt, storniert, Notiz
-- goenner_payments.invoice_id  Zahlung zeigt auf die Rechnung (Teilzahlungen, Restbetrag)

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  member_id uuid references public.goenner_members (id) on delete set null,
  contact_id uuid references public.rechnungskontakte (id) on delete set null,
  recipient_name text not null check (char_length(recipient_name) between 1 and 200),
  recipient_email text not null default '',
  year int not null check (year between 2020 and 2100),
  issue_date date not null default current_date,
  due_date date not null,
  items jsonb not null default '[]'::jsonb,
  total_chf numeric(10, 2) not null check (total_chf >= 0 and total_chf <= 1000000),
  status text not null default 'entwurf'
    check (status in ('entwurf', 'versendet', 'teilbezahlt', 'bezahlt', 'storniert', 'abgeschrieben')),
  reminder_level int not null default 0 check (reminder_level between 0 and 2),
  qr_reference text,
  pdf_path text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists invoices_member_idx on public.invoices (member_id);
create index if not exists invoices_year_status_idx on public.invoices (year, status);

create table if not exists public.invoice_events (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  kind text not null check (kind in ('erstellt', 'versendet', 'erinnert', 'gemahnt', 'zahlung', 'storniert', 'notiz')),
  amount_chf numeric(10, 2),
  note text,
  created_at timestamptz not null default now()
);

create index if not exists invoice_events_invoice_idx on public.invoice_events (invoice_id, created_at);

alter table public.goenner_payments
  add column if not exists invoice_id uuid references public.invoices (id) on delete set null;

-- Nur Admins (wie die übrigen Finanz-Tabellen)
alter table public.invoices enable row level security;
alter table public.invoice_events enable row level security;

drop policy if exists invoices_admin_all on public.invoices;
create policy invoices_admin_all on public.invoices for all
  using (exists (select 1 from public.admin_users u where u.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users u where u.user_id = auth.uid()));

drop policy if exists invoice_events_admin_all on public.invoice_events;
create policy invoice_events_admin_all on public.invoice_events for all
  using (exists (select 1 from public.admin_users u where u.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users u where u.user_id = auth.uid()));
