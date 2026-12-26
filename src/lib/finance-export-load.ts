import type { BudgetEntryRow } from "@/lib/budget";
import { EXPENSE_COLUMNS, type ExpenseCategory, type ExpenseRow } from "@/lib/expenses";
import { buildExportData, type ExportData, type ExportInvoicePayment, type ExportMember } from "@/lib/finance-export";
import { GOENNER_FINANCE_START_YEAR, type GoennerPaymentRow } from "@/lib/goenner-finance";
import type { PrizeMoneyRow } from "@/lib/prize-money";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";

const BUDGET_COLUMNS = "id,entry_date,amount_chf,scope,category,label,frequency,ends_on";

/** Alle Daten für den Jahresexport laden (mit der Anmeldung des Admins, RLS gilt). */
export async function loadExportData(year: number): Promise<ExportData & { error: string | null }> {
  const supabase = await createSupabaseUserServerClient();

  // Unterkategorie gibt es erst ab Migration 029: fehlt sie, ohne sie laden.
  let budgetRes = await supabase.from("budget_entries").select(`${BUDGET_COLUMNS},subcategory`);
  if (budgetRes.error && /subcategory/i.test(budgetRes.error.message)) {
    budgetRes = await supabase.from("budget_entries").select(BUDGET_COLUMNS);
  }

  const [membersRes, paymentsRes, prizesRes, invRes, invEvRes, expRes, expCatRes] = await Promise.all([
    supabase.from("goenner_members").select("id,name,category"),
    supabase.from("goenner_payments").select("*"),
    supabase.from("prize_money").select("*"),
    supabase.from("invoices").select("id,number,member_id,recipient_name"),
    supabase.from("invoice_events").select("*").eq("kind", "zahlung"),
    supabase.from("expense_transactions").select(EXPENSE_COLUMNS).gte("booked_on", `${year}-01-01`).lte("booked_on", `${year}-12-31`).order("booked_on").limit(5000),
    supabase.from("expense_categories").select("id,name,area,color,sort").order("sort"),
  ]);

  // Bezahlte Rechnungen ohne Gönner-Kontakt: die Gönner-Rechnungen stecken schon in den Gönner-Zahlungen.
  const freeInvoices = new Map(
    (invRes.data ?? []).filter((i) => !i.member_id).map((i) => [String(i.id), { number: String(i.number), recipient: String(i.recipient_name) }]),
  );
  const invoicePayments: ExportInvoicePayment[] = [];
  for (const e of (invEvRes.data ?? []) as { invoice_id: string; amount_chf: unknown; paid_on?: string | null; created_at: string; note?: string | null }[]) {
    const inv = freeInvoices.get(e.invoice_id);
    if (!inv) continue;
    invoicePayments.push({
      date: String(e.paid_on ?? e.created_at).slice(0, 10),
      amount: Number(e.amount_chf) || 0,
      recipient: inv.recipient,
      number: inv.number,
      note: e.note ?? "",
    });
  }

  const data = buildExportData(year, {
    members: (membersRes.data as ExportMember[] | null) ?? [],
    payments: ((paymentsRes.data as GoennerPaymentRow[] | null) ?? []).map((p) => ({ ...p, amount_chf: Number(p.amount_chf) })),
    prizes: ((prizesRes.data as PrizeMoneyRow[] | null) ?? []).map((p) => ({ ...p, amount_chf: Number(p.amount_chf) })),
    budget: ((budgetRes.data as BudgetEntryRow[] | null) ?? []).map((b) => ({ ...b, amount_chf: Number(b.amount_chf) })),
    invoicePayments,
    expenses: ((expRes.data ?? []) as unknown as ExpenseRow[]).map((e) => ({
      ...e,
      amount_chf: Number(e.amount_chf),
      original_amount: e.original_amount == null ? null : Number(e.original_amount),
      tags: Array.isArray(e.tags) ? e.tags : [],
    })),
    expenseCategories: (expCatRes.data as ExpenseCategory[] | null) ?? [],
  });

  const error = budgetRes.error?.message ?? membersRes.error?.message ?? paymentsRes.error?.message ?? prizesRes.error?.message ?? expRes.error?.message ?? null;
  return { ...data, error };
}

/** Jahre für die Auswahl: ab Start der Finanzdaten bis heute, neustes zuerst. */
export function exportYears(now = new Date()): number[] {
  const out: number[] = [];
  for (let y = now.getFullYear(); y >= GOENNER_FINANCE_START_YEAR; y--) out.push(y);
  return out;
}
