# Supabase SQL prompts

Numbered scripts for the Supabase SQL Editor. **Higher number = newer. Newest file is always at the bottom.**

## Convention

- Filename: `NNN_short_snake_name.sql` (3-digit zero-padded)
- Next new prompt: take the highest existing number + 1 (currently next = `034_…`)
- Jede neue Tabelle: `alter table … enable row level security;` direkt in derselben Datei setzen. Ohne RLS ist sie über den öffentlichen anon-Key lesbar.
- Prefer additive migrations (`alter` / `create if not exists`) over rewriting older files when the DB may already be live
- Keep a short header comment: what it does + which earlier number it assumes

## Order (run top → bottom on a fresh project)

| # | File |
|---|------|
| 001 | newsletter_subscribers |
| 002 | blog_and_sponsors |
| 003 | admin_auth_rls |
| 004 | goenner_inquiries |
| 005 | goenner_inquiries_add_address |
| 006 | goenner_inquiries_membership_sponsoring |
| 007 | goenner_inquiries_status_amount |
| 008 | post_zweites_podium_pgt |
| 009 | goenner_inquiries_membership_hundert |
| 010 | goenner_finance |
| 011 | goenner_inquiries_inbox_fields |
| 012 | goenner_inquiries_delete_policy |
| 013 | post_sieg_in_den_niederlanden |
| 014 | post_juli_2026 |
| 015 | post_aufstieg_hotelplanner |
| 016 | goenner_annual_amount |
| 017 | goenner_sponsors_partners |
| 018 | goenner_member_since |
| 019 | goenner_mail_flow |
| 020 | admin_inbox_seen_prize_money |
| 021 | prize_money_kind |
| 022 | member_wall_visible |
| 023 | tournament |
| 024 | tournament_reminded_at |
| 025 | kalender_events |
| 026 | rechnungskontakte |
| 027 | budget (Häufigkeit und Enddatum) |
| 028 | budget_golf_2025 (Golf-Ausgaben 2025 als Startdaten) |
| 029 | budget_subcategories (Unterkategorien, bestehende Einträge zugeordnet) |
| 030 | tournament_archive (Turniere abschliessen und archivieren) |
| 031 | security_hardening (RLS für newsletter_subscribers, anon ohne Tabellenrechte, Storage ohne Auflistung) |
| 032 | invoices (Rechnungen mit Verlauf; Entwurf, noch nicht angewendet) |
| 033 | kalender_hotelplanner_2027 (alle weiteren Turniere 2027, nur fehlende werden eingefügt) |
