import { membershipPriceChf, type ContributionType, type MemberCategory } from "@/content/goennerMemberships";

/** Finance ledger starts in calendar year 2022. */
export const GOENNER_FINANCE_START_YEAR = 2022;

export type GoennerMemberRow = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  street: string | null;
  postal_code: string | null;
  city: string | null;
  membership_id: string;
  /** Vereinbarter Jahresbeitrag (CHF); null = Listenpreis der Stufe (Migration 016) */
  annual_amount_chf?: number | null;
  /** Gönner (Default) / Sponsor / Partner — Migration 017 */
  category?: MemberCategory | null;
  /** Art der Leistung: Geld (Default), Prämien, Spesen, Material, Verband — Migration 017 */
  contribution_type?: ContributionType | null;
  /** Firma / Organisation */
  organization?: string | null;
  /** Eintrittsdatum (YYYY-MM-DD) — Migration 018 */
  member_since?: string | null;
  notes: string | null;
  active: boolean;
  /** Name im öffentlichen Laufband. Fehlt, solange Migration 022 nicht gelaufen ist. */
  wall_visible?: boolean;
  inquiry_id: string | null;
  /** Feste Kundennummer ab 1001 (Migration 035) */
  customer_no?: number | null;
  created_at: string;
  updated_at: string;
};

export type GoennerPaymentMethod = "twint" | "bank" | "cash" | "other";

export type GoennerPaymentRow = {
  id: string;
  member_id: string;
  amount_chf: number;
  paid_on: string;
  year: number;
  membership_id: string | null;
  method: GoennerPaymentMethod;
  note: string | null;
  inquiry_id: string | null;
  created_at: string;
};

export type GoennerMemberWithTotals = GoennerMemberRow & {
  total_chf: number;
  year_chf: number;
  last_year_chf: number;
  payment_count: number;
  last_paid_on: string | null;
};

/** Betrag, der beim "Als bezahlt markieren" für ein Jahr verbucht wird */
export function expectedAnnualChf(
  member: Pick<GoennerMemberRow, "annual_amount_chf" | "membership_id" | "contribution_type">,
): number {
  // Sachleistungen erzeugen kein Soll in CHF
  if (member.contribution_type === "material") return 0;
  const own = member.annual_amount_chf;
  if (own != null && Number.isFinite(Number(own))) return Number(own);
  // Individuelle Vereinbarungen ohne festen Betrag: kein Listenpreis unterstellen
  if (["sponsoring", "unterstuetzung", "partner"].includes(member.membership_id)) return 0;
  return membershipPriceChf(member.membership_id);
}

/** «Ab 2027 gebe ich 1000»: Betrag gilt ab from_year (Migration 034). */
export type GoennerAmountChange = {
  id: string;
  member_id: string;
  from_year: number;
  amount_chf: number;
  note: string | null;
};

/** Jahr, ab dem ein Kontakt dabei ist (aus «Mitglied seit»), sonst null */
export function startYearOf(member: Pick<GoennerMemberRow, "member_since">): number | null {
  return member.member_since ? Number(member.member_since.slice(0, 4)) : null;
}

/**
 * Soll für ein bestimmtes Jahr: 0 vor dem Eintritt, sonst der zuletzt gültige Betragswechsel,
 * sonst der Jahresbetrag. So verändert ein Wechsel ab 2027 die Vorjahre in der Matrix nicht.
 */
export function expectedChfForYear(
  member: Pick<GoennerMemberRow, "id" | "annual_amount_chf" | "membership_id" | "contribution_type" | "member_since">,
  year: number,
  changes: Pick<GoennerAmountChange, "member_id" | "from_year" | "amount_chf">[] = [],
): number {
  const start = startYearOf(member);
  if (start != null && year < start) return 0;
  if (member.contribution_type === "material") return 0;
  const change = changes
    .filter((c) => c.member_id === member.id && c.from_year <= year)
    .sort((a, b) => b.from_year - a.from_year)[0];
  if (change) return Number(change.amount_chf);
  return expectedAnnualChf(member);
}

/** Bezahlt = mindestens eine Zahlung mit Datum im betreffenden Kalenderjahr */
export function paymentsInYear(payments: GoennerPaymentRow[], memberId: string, year: number) {
  return payments.filter((p) => p.member_id === memberId && p.year === year);
}

/** Buchungsdatum für "bezahlt in Jahr X": heute im laufenden Jahr, sonst 31.12. des Jahres */
export function paidOnForYear(year: number, now = new Date()): string {
  if (year === now.getFullYear()) {
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  }
  return `${year}-12-31`;
}

export function parseAmountOrNull(raw: unknown): number | null | "invalid" {
  if (raw == null || String(raw).trim() === "") return null;
  const n = typeof raw === "number" ? raw : parseFloat(String(raw).replace("'", "").replace(",", "."));
  if (!Number.isFinite(n) || n < 0 || n > 1_000_000) return "invalid";
  return Math.round(n * 100) / 100;
}

/** "CHF 1’000.00" — eigene Formatierung, weil Node und Browser für de-CH unterschiedliche Apostrophe liefern (Hydration). */
export function chfFmt(n: number) {
  const v = Math.round(Number(n || 0) * 100) / 100;
  const [int, dec] = Math.abs(v).toFixed(2).split(".");
  return `${v < 0 ? "-" : ""}CHF ${int.replace(/\B(?=(\d{3})+(?!\d))/g, "’")}.${dec}`;
}

export function sumPaymentsForYear(payments: Pick<GoennerPaymentRow, "amount_chf" | "year">[], year: number) {
  return payments
    .filter((p) => p.year === year)
    .reduce((s, p) => s + Number(p.amount_chf || 0), 0);
}

export function sumPaymentsTotal(payments: Pick<GoennerPaymentRow, "amount_chf" | "year">[]) {
  return payments
    .filter((p) => p.year >= GOENNER_FINANCE_START_YEAR)
    .reduce((s, p) => s + Number(p.amount_chf || 0), 0);
}

export function withMemberTotals(
  member: GoennerMemberRow,
  payments: GoennerPaymentRow[],
  now = new Date(),
): GoennerMemberWithTotals {
  const year = now.getFullYear();
  const lastYear = year - 1;
  const mine = payments.filter((p) => p.member_id === member.id);
  const lastPaid = [...mine].sort((a, b) => b.paid_on.localeCompare(a.paid_on))[0]?.paid_on ?? null;
  return {
    ...member,
    total_chf: sumPaymentsTotal(mine),
    year_chf: sumPaymentsForYear(mine, year),
    last_year_chf: sumPaymentsForYear(mine, lastYear),
    payment_count: mine.length,
    last_paid_on: lastPaid,
  };
}

/** Datum aus Formular/API: "" → null, YYYY-MM-DD → String, sonst "invalid" */
export function parseDateOrNull(raw: unknown): string | null | "invalid" {
  const t = String(raw ?? "").trim();
  if (!t) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t) || Number.isNaN(Date.parse(t))) return "invalid";
  return t;
}

/** "2023-05-10" → "10.05.2023" */
export function formatDateCh(iso: string | null | undefined): string {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}.${m}.${y}`;
}
