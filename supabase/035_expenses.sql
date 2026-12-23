-- Ausgaben: einzelne Buchungen (Bank, Kreditkarte) mit Kategorie, Tags, Fix/Variabel und Golf/Privat.
-- Run in Supabase SQL Editor. Assumes 003_admin_auth_rls.sql (public.admin_users).
-- 035_expenses.sql

-- Kategorien, die im Admin gepflegt werden (Name ist der Schlüssel in den Buchungen)
create table if not exists public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 60),
  area text not null default 'golf' check (area in ('golf', 'privat', 'gemischt', 'ausgeschlossen')),
  color text not null default '#6f6c66' check (color ~ '^#[0-9a-fA-F]{6}$'),
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

-- Tags zum Filtern ähnlicher Themen (Name ist der Schlüssel in den Buchungen)
create table if not exists public.expense_tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 40),
  color text not null default '#6f6c66' check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.expense_transactions (
  id uuid primary key default gen_random_uuid(),
  booked_on date not null,
  source text not null default 'Bank' check (char_length(source) <= 30),
  description text not null default '' check (char_length(description) <= 300),
  merchant text not null default '' check (char_length(merchant) <= 120),
  amount_chf numeric(12,2) not null,          -- Ausgabe positiv, Rückerstattung negativ
  original_amount numeric(12,2),
  original_currency text check (original_currency is null or char_length(original_currency) = 3),
  area text not null default 'golf' check (area in ('golf', 'privat', 'gemischt')),
  cost_type text not null default 'variabel' check (cost_type in ('fix', 'variabel')),
  category text not null default '' check (char_length(category) <= 60),
  subcategory text not null default '' check (char_length(subcategory) <= 80),
  tags text[] not null default '{}',
  counted boolean not null default true,       -- false = nicht im Budget (z. B. Verpflegung über Pauschale)
  reviewed boolean not null default false,     -- von Hand durchgesehen
  note text not null default '' check (char_length(note) <= 300),
  import_key text unique,                      -- verhindert doppelten Import derselben Buchung
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists expense_transactions_date_idx on public.expense_transactions (booked_on);
create index if not exists expense_transactions_tags_idx on public.expense_transactions using gin (tags);

alter table public.expense_categories enable row level security;
alter table public.expense_tags enable row level security;
alter table public.expense_transactions enable row level security;

drop policy if exists "Admins manage expense categories" on public.expense_categories;
create policy "Admins manage expense categories" on public.expense_categories for all
  using (exists (select 1 from public.admin_users u where u.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users u where u.user_id = auth.uid()));

drop policy if exists "Admins manage expense tags" on public.expense_tags;
create policy "Admins manage expense tags" on public.expense_tags for all
  using (exists (select 1 from public.admin_users u where u.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users u where u.user_id = auth.uid()));

drop policy if exists "Admins manage expense transactions" on public.expense_transactions;
create policy "Admins manage expense transactions" on public.expense_transactions for all
  using (exists (select 1 from public.admin_users u where u.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users u where u.user_id = auth.uid()));

-- Tag bei mehreren Buchungen hinzufügen oder entfernen (läuft mit den Rechten des Admins, RLS gilt)
create or replace function public.expense_bulk_tag(ids uuid[], add_tag text default null, remove_tag text default null)
returns void language sql security invoker set search_path = public as $$
  update public.expense_transactions
     set tags = array_append(tags, add_tag), updated_at = now()
   where add_tag is not null and id = any(ids) and not (add_tag = any(tags));
  update public.expense_transactions
     set tags = array_remove(tags, remove_tag), updated_at = now()
   where remove_tag is not null and id = any(ids) and remove_tag = any(tags);
$$;

-- Tag umbenennen (auch in allen Buchungen)
create or replace function public.expense_tag_rename(old_name text, new_name text)
returns void language sql security invoker set search_path = public as $$
  update public.expense_transactions set tags = array_replace(tags, old_name, new_name), updated_at = now() where old_name = any(tags);
  update public.expense_tags set name = new_name where name = old_name;
$$;

-- Tag löschen (auch aus allen Buchungen)
create or replace function public.expense_tag_delete(tag_name text)
returns void language sql security invoker set search_path = public as $$
  update public.expense_transactions set tags = array_remove(tags, tag_name), updated_at = now() where tag_name = any(tags);
  delete from public.expense_tags where name = tag_name;
$$;

-- Kategorie umbenennen (auch in allen Buchungen)
create or replace function public.expense_category_rename(old_name text, new_name text)
returns void language sql security invoker set search_path = public as $$
  update public.expense_transactions set category = new_name, updated_at = now() where category = old_name;
  update public.expense_categories set name = new_name where name = old_name;
$$;
