/**
 * Finanz-Oberfläche: Soll/Ist pro Kontakt und Jahr, offene Posten, Monatsfluss.
 * Reine Funktionen (Server und Client), arbeiten nur mit bestehenden Tabellen:
 * goenner_members, goenner_payments, prize_money, budget_entries.
 */
import { categoryOf, type CategoryId } from "@/components/admin/admin-ui";
import { monthlyAmounts, type BudgetEntryRow } from "@/lib/budget";
import {
  GOENNER_FINANCE_START_YEAR,
  expectedChfForYear,
  type GoennerAmountChange,
  type GoennerMemberRow,
  type GoennerPaymentRow,
} from "@/lib/goenner-finance";
import { prizeKindOf, type PrizeMoneyRow } from "@/lib/prize-money";

/** paid = Soll erreicht · partial = teilweise · open = laufendes Jahr offen · arrears = Vorjahr nicht bezahlt · extra = ohne Soll bezahlt · none = nichts geschuldet */
export type CellState = "paid" | "partial" | "open" | "arrears" | "extra" | "none";

export type LedgerCell = { year: number; soll: number; ist: number; state: CellState; count: number };

export type InvoiceTrace = {
  invoice_number: string | null;
  invoice_mail_sent_at: string | null;
  reminder_sent_at: string | null;
  thank_you_sent_at: string | null;
};

export type LedgerRow = {
  member: GoennerMemberRow;
  category: CategoryId;
  cells: LedgerCell[];
  total: number;
  /** Offener Betrag im laufenden Jahr */
  openNow: number;
  /** Rückstand aus Vorjahren */
  arrears: number;
  lastPaid: string | null;
  invoice: InvoiceTrace | null;
};

export const STATE_LABEL: Record<CellState, string> = {
  paid: "bezahlt",
  partial: "teilbezahlt",
  open: "offen",
  arrears: "Rückstand",
  extra: "freiwillig",
  none: "kein Beitrag",
};

export function financeYears(now = new Date()): number[] {
  const out: number[] = [];
  for (let y = GOENNER_FINANCE_START_YEAR; y <= now.getFullYear(); y++) out.push(y);
  return out;
}

/** Ab welchem Jahr ein Kontakt etwas schuldet: Eintritt, sonst erste Zahlung, sonst Erfassung. */
function startYear(member: GoennerMemberRow, mine: GoennerPaymentRow[]): number {
  if (member.member_since) return Number(member.member_since.slice(0, 4));
  const first = mine.reduce((min, p) => Math.min(min, p.year), Infinity);
  if (Number.isFinite(first)) return first;
  return Number(member.created_at.slice(0, 4));
}

export function buildLedger(
  members: GoennerMemberRow[],
  payments: GoennerPaymentRow[],
  invoices: Map<string, InvoiceTrace> = new Map(),
  now = new Date(),
  changes: GoennerAmountChange[] = [],
): LedgerRow[] {
  const years = financeYears(now);
  const current = now.getFullYear();
  const byMember = new Map<string, GoennerPaymentRow[]>();
  for (const p of payments) {
    const list = byMember.get(p.member_id) ?? [];
    list.push(p);
    byMember.set(p.member_id, list);
  }
  return members.map((member) => {
    const mine = byMember.get(member.id) ?? [];
    const from = startYear(member, mine);
    const lastPayYear = mine.reduce((max, p) => Math.max(max, p.year), -Infinity);
    const cells = years.map((year): LedgerCell => {
      const inYear = mine.filter((p) => p.year === year);
      const ist = inYear.reduce((s, p) => s + Number(p.amount_chf || 0), 0);
      // Kein Soll vor dem Eintritt und für Inaktive nach ihrer letzten Zahlung
      const owes = year >= from && (member.active || year <= lastPayYear);
      // Soll pro Jahr: Betragswechsel gelten erst ab ihrem Jahr, Vorjahre bleiben unverändert
      const soll = owes ? expectedChfForYear(member, year, changes) : 0;
      let state: CellState;
      if (soll <= 0) state = ist > 0 ? "extra" : "none";
      else if (ist >= soll - 0.005) state = "paid";
      else if (ist > 0) state = "partial";
      else state = year === current ? "open" : "arrears";
      return { year, soll, ist, state, count: inYear.length };
    });
    const now0 = cells.find((c) => c.year === current);
    const openNow = now0 ? Math.max(0, now0.soll - now0.ist) : 0;
    // Rückstand: nur unbezahlte oder teilbezahlte Vorjahre
    const arrears = cells
      .filter((c) => c.year < current && (c.state === "arrears" || c.state === "partial"))
      .reduce((s, c) => s + (c.soll - c.ist), 0);
    const lastPaid = [...mine].sort((a, b) => b.paid_on.localeCompare(a.paid_on))[0]?.paid_on ?? null;
    return {
      member,
      category: categoryOf(member),
      cells,
      total: mine.reduce((s, p) => s + Number(p.amount_chf || 0), 0),
      openNow,
      arrears,
      lastPaid,
      invoice: member.inquiry_id ? (invoices.get(member.inquiry_id) ?? null) : null,
    };
  });
}

export type YearSummary = { year: number; soll: number; ist: number; paidCount: number; owingCount: number };

export function summarizeYears(rows: LedgerRow[]): YearSummary[] {
  const map = new Map<number, YearSummary>();
  for (const r of rows) {
    for (const c of r.cells) {
      const s = map.get(c.year) ?? { year: c.year, soll: 0, ist: 0, paidCount: 0, owingCount: 0 };
      s.soll += c.soll;
      s.ist += c.ist;
      if (c.soll > 0) s.owingCount += 1;
      if (c.state === "paid") s.paidCount += 1;
      map.set(c.year, s);
    }
  }
  return [...map.values()].sort((a, b) => a.year - b.year);
}

/** Wo steht ein offener Posten im Ablauf? Aus den Mail-Daten der Anfrage abgeleitet. */
export function invoiceStage(inv: InvoiceTrace | null): { label: string; tone: "muted" | "warn" | "err" | "ink" } {
  if (!inv || (!inv.invoice_number && !inv.invoice_mail_sent_at)) return { label: "keine Rechnung erfasst", tone: "muted" };
  if (inv.reminder_sent_at) return { label: "erinnert", tone: "err" };
  if (inv.invoice_mail_sent_at) return { label: "Rechnung versendet", tone: "warn" };
  return { label: "Rechnung erstellt", tone: "ink" };
}

/** Tage seit einem Datum (für «seit 34 Tagen») */
export function daysSince(iso: string | null | undefined, now = new Date()): number | null {
  if (!iso) return null;
  const t = Date.parse(iso.length === 10 ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now.getTime() - t) / 86_400_000));
}

export type MonthFlow = { income: number; goenner: number; prizes: number; expense: number };

/** Monatsfluss eines Jahres: Eingänge (Beiträge, Preisgelder) und Golf-Ausgaben. */
export function monthFlow(
  year: number,
  payments: GoennerPaymentRow[],
  prizes: PrizeMoneyRow[],
  budget: BudgetEntryRow[],
): MonthFlow[] {
  const out: MonthFlow[] = Array.from({ length: 12 }, () => ({ income: 0, goenner: 0, prizes: 0, expense: 0 }));
  for (const p of payments) {
    if (p.year !== year) continue;
    const m = Number(p.paid_on.slice(5, 7)) - 1;
    if (m >= 0 && m < 12) out[m].goenner += Number(p.amount_chf || 0);
  }
  for (const r of prizes) {
    if (r.year !== year) continue;
    const m = Number(r.event_date.slice(5, 7)) - 1;
    if (m >= 0 && m < 12) out[m].prizes += Number(r.amount_chf || 0);
  }
  for (const { months } of monthlyAmounts(budget.filter((b) => b.scope === "golf"), year)) {
    months.forEach((v, i) => (out[i].expense += v));
  }
  for (const m of out) m.income = m.goenner + m.prizes;
  return out;
}

export type SourceRow = { id: string; label: string; amount: number };

export function incomeSources(year: number, rows: LedgerRow[], payments: GoennerPaymentRow[], prizes: PrizeMoneyRow[]): SourceRow[] {
  const cat = new Map(rows.map((r) => [r.member.id, r.category]));
  const sum = { goenner: 0, sponsor: 0, partner: 0 } as Record<CategoryId, number>;
  for (const p of payments) if (p.year === year) sum[cat.get(p.member_id) ?? "goenner"] += Number(p.amount_chf || 0);
  let prize = 0;
  let proam = 0;
  for (const r of prizes) {
    if (r.year !== year) continue;
    if (prizeKindOf(r) === "proam") proam += Number(r.amount_chf || 0);
    else prize += Number(r.amount_chf || 0);
  }
  return [
    { id: "goenner", label: "Gönner", amount: sum.goenner },
    { id: "sponsor", label: "Sponsoren", amount: sum.sponsor },
    { id: "partner", label: "Partner", amount: sum.partner },
    { id: "prize", label: "Preisgelder", amount: prize },
    { id: "proam", label: "ProAms", amount: proam },
  ];
}

export const METHOD_LABEL: Record<string, string> = { twint: "TWINT", bank: "Bank", cash: "Bar", other: "Andere" };

/** CSV für Treuhand/Excel: Semikolon, UTF-8 mit BOM */
export function toCsv(head: string[], rows: (string | number)[][]): string {
  const esc = (v: string | number) => {
    const s = String(v ?? "");
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + [head, ...rows].map((r) => r.map(esc).join(";")).join("\r\n");
}

export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
