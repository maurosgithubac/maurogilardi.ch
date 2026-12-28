import { requireAdmin } from "@/lib/admin-auth";
import { AdminBudgetClient } from "@/components/admin-budget-client";
import { AdminPageHeader } from "@/components/admin/ui/admin-page-header";
import type { BudgetEntryRow } from "@/lib/budget";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";

export const dynamic = "force-dynamic";

const BASE_COLUMNS = "id,entry_date,amount_chf,scope,category,label,frequency,ends_on";

export default async function AdminBudgetPage() {
  await requireAdmin();
  const supabase = await createSupabaseUserServerClient();
  const currentYear = new Date().getFullYear();

  // Mit Unterkategorie (Migration 029). Fehlt die Spalte noch, ohne sie laden, damit die Seite weiter läuft.
  type EntriesRes = { data: Record<string, unknown>[] | null; error: { message: string } | null };
  let entriesRes: EntriesRes = await supabase.from("budget_entries").select(`${BASE_COLUMNS},subcategory`).order("entry_date", { ascending: false });
  const subMissing = Boolean(entriesRes.error) && /subcategory/i.test(entriesRes.error?.message ?? "");
  if (subMissing) {
    entriesRes = await supabase.from("budget_entries").select(BASE_COLUMNS).order("entry_date", { ascending: false });
  }

  const [paymentsRes, prizesRes, invRes, invEvRes] = await Promise.all([
    supabase.from("goenner_payments").select("paid_on,amount_chf"),
    supabase.from("prize_money").select("year,amount_chf"),
    supabase.from("invoices").select("id,member_id"),
    supabase.from("invoice_events").select("*").eq("kind", "zahlung"),
  ]);

  const entries = (entriesRes.data ?? []).map((e) => ({ ...e, amount_chf: Number(e.amount_chf) })) as unknown as BudgetEntryRow[];
  const incomeByYear: Record<string, number> = {};
  const add = (year: string, amount: unknown) => {
    incomeByYear[year] = (incomeByYear[year] ?? 0) + Number(amount || 0);
  };
  // Budget zählt nach Zahlungsdatum (Geld auf dem Konto), auch wenn eine Zahlung für die nächste Saison gilt
  for (const p of paymentsRes.data ?? []) add(String(p.paid_on).slice(0, 4), p.amount_chf);
  // Bezahlte Rechnungen ohne Gönner-Kontakt (z. B. freie Rechnungen): kommen sonst nirgends ins Budget
  const withoutMember = new Set((invRes.data ?? []).filter((i) => !i.member_id).map((i) => i.id));
  for (const e of (invEvRes.data ?? []) as { invoice_id: string; amount_chf: unknown; paid_on?: string | null; created_at: string }[]) {
    if (withoutMember.has(e.invoice_id)) add(String(e.paid_on ?? e.created_at).slice(0, 4), e.amount_chf);
  }
  for (const r of prizesRes.data ?? []) add(String(r.year), r.amount_chf);

  // Alle Jahre vom ersten erfassten Eintrag bis zum nächsten Jahr, damit ältere Jahre nach dem Jahreswechsel nicht verschwinden
  const firstYear = Math.min(currentYear - 1, ...entries.map((e) => Number(String(e.entry_date).slice(0, 4))).filter((n) => Number.isFinite(n)));
  const years = Array.from({ length: currentYear + 1 - firstYear + 1 }, (_, i) => firstYear + i);

  return (
    <div className="ap-page ap-page--wide">
      <AdminPageHeader
        eyebrow="Finanzen"
        title="Budget"
        description="Alle Kategorien auf einen Blick. Je mehr Ausgaben, desto grösser die Kachel. Kachel antippen, Unterkategorie wählen, Betrag eintragen."
      />
      {entriesRes.error ? (
        <p className="ap-banner ap-banner--warn" role="status">
          Die Budget-Tabelle fehlt noch. In Supabase ausführen: <code>supabase/027_budget.sql</code>
        </p>
      ) : null}
      {subMissing ? (
        <p className="ap-banner ap-banner--warn" role="status">
          Für Unterkategorien bitte in Supabase ausführen: <code>supabase/029_budget_subcategories.sql</code>
        </p>
      ) : null}
      <AdminBudgetClient entries={entries} incomeByYear={incomeByYear} years={years} defaultYear={currentYear} />
    </div>
  );
}
