import type { BudgetEntryRow } from "@/lib/budget";
import type { InvoiceTrace } from "@/lib/finance-ledger";
import { loadAmountChanges } from "@/lib/goenner-amounts";
import type { GoennerAmountChange, GoennerMemberRow, GoennerPaymentRow } from "@/lib/goenner-finance";
import { todayIso } from "@/lib/invoices";
import type { PrizeMoneyRow } from "@/lib/prize-money";
import { createSupabaseUserServerClient } from "@/lib/supabase/user-server";

export type FinanceData = {
  members: GoennerMemberRow[];
  payments: GoennerPaymentRow[];
  /** Betragswechsel ab einem Jahr (Migration 034) */
  changes: GoennerAmountChange[];
  prizes: PrizeMoneyRow[];
  budget: BudgetEntryRow[];
  /** Rechnungs- und Mail-Daten der Anfrage, Schlüssel = inquiry_id */
  invoices: [string, InvoiceTrace][];
  /** Rechnungsverlauf (Migration 032); null, solange die Tabelle fehlt */
  invoiceSummary: { open: number; openCount: number; overdue: number; overdueCount: number; drafts: number } | null;
  error: string | null;
};

/** Alles, was die Finanz-Oberfläche braucht, in einem Durchgang. */
export async function loadFinanceData(): Promise<FinanceData> {
  const supabase = await createSupabaseUserServerClient();
  const [membersRes, paymentsRes, prizesRes, budgetRes, inqRes, invRes, invEvRes, changes] = await Promise.all([
    supabase.from("goenner_members").select("*").order("name", { ascending: true }),
    supabase.from("goenner_payments").select("*").order("paid_on", { ascending: false }),
    supabase.from("prize_money").select("*").order("event_date", { ascending: false }),
    supabase.from("budget_entries").select("id,entry_date,amount_chf,scope,category,label,frequency,ends_on").eq("scope", "golf"),
    supabase.from("goenner_inquiries").select("id,invoice_number,invoice_mail_sent_at,reminder_sent_at,thank_you_sent_at"),
    supabase.from("invoices").select("id,status,due_date,total_chf"),
    supabase.from("invoice_events").select("invoice_id,kind,amount_chf").eq("kind", "zahlung"),
    loadAmountChanges(supabase),
  ]);

  let invoiceSummary: FinanceData["invoiceSummary"] = null;
  if (!invRes.error) {
    const today = todayIso();
    const paid = new Map<string, number>();
    for (const e of invEvRes.data ?? []) paid.set(e.invoice_id, (paid.get(e.invoice_id) ?? 0) + Number(e.amount_chf || 0));
    invoiceSummary = { open: 0, openCount: 0, overdue: 0, overdueCount: 0, drafts: 0 };
    for (const i of invRes.data ?? []) {
      if (i.status === "entwurf") invoiceSummary.drafts += 1;
      if (!["entwurf", "versendet", "teilbezahlt"].includes(i.status)) continue;
      const rest = Math.max(0, Number(i.total_chf) - (paid.get(i.id) ?? 0));
      invoiceSummary.open += rest;
      invoiceSummary.openCount += 1;
      if (i.status !== "entwurf" && i.due_date < today) {
        invoiceSummary.overdue += rest;
        invoiceSummary.overdueCount += 1;
      }
    }
  }

  const invoices: [string, InvoiceTrace][] = inqRes.error
    ? []
    : (inqRes.data ?? []).map((r) => [
        String(r.id),
        {
          invoice_number: r.invoice_number ?? null,
          invoice_mail_sent_at: r.invoice_mail_sent_at ?? null,
          reminder_sent_at: r.reminder_sent_at ?? null,
          thank_you_sent_at: r.thank_you_sent_at ?? null,
        },
      ]);

  return {
    members: (membersRes.data as GoennerMemberRow[] | null) ?? [],
    payments: ((paymentsRes.data as GoennerPaymentRow[] | null) ?? []).map((p) => ({ ...p, amount_chf: Number(p.amount_chf) })),
    changes,
    prizes: ((prizesRes.data as PrizeMoneyRow[] | null) ?? []).map((p) => ({ ...p, amount_chf: Number(p.amount_chf) })),
    budget: ((budgetRes.data as BudgetEntryRow[] | null) ?? []).map((b) => ({ ...b, amount_chf: Number(b.amount_chf) })),
    invoices,
    invoiceSummary,
    error: membersRes.error?.message ?? paymentsRes.error?.message ?? null,
  };
}
