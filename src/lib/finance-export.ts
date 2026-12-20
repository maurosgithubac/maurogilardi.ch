/**
 * Jahresexport Finanzen: Golf und Privat, je Einnahmen und Ausgaben, je Kategorie.
 * Reine Funktionen (Server und Client). Die Daten lädt finance-export-load.ts.
 *
 * Zuordnung zum Jahr (wie im Budget):
 * - Gönner-, Sponsoren- und Partnerzahlungen nach Zahlungsdatum (Geld auf dem Konto)
 * - Preisgelder und ProAms nach Turnierjahr
 * - Freie Rechnungen (ohne Gönner-Kontakt) nach Zahlungsdatum
 * - Ausgaben: einmalige im Buchungsjahr, wiederkehrende mit dem Anteil, der aufs Jahr fällt
 */
import { FREQUENCY_LABEL, GOLF_CATEGORIES, PRIVAT_CATEGORIES, categoryColor, monthlyAmounts, type BudgetEntryRow } from "@/lib/budget";
import type { GoennerPaymentRow } from "@/lib/goenner-finance";
import { prizeKindOf, type PrizeMoneyRow } from "@/lib/prize-money";

export type ExportScope = "golf" | "privat";
export type ExportKind = "einnahmen" | "ausgaben";

export type ExportRow = {
  /** YYYY-MM-DD */
  date: string;
  label: string;
  detail: string;
  note: string;
  amount: number;
};

export type ExportCategory = {
  /** z. B. golf.ausgaben.flug */
  key: string;
  scope: ExportScope;
  kind: ExportKind;
  id: string;
  label: string;
  color: string;
  rows: ExportRow[];
  total: number;
  /** Betrag je Monat (Jan–Dez), für Diagramme */
  months: number[];
};

export type ExportData = { year: number; categories: ExportCategory[] };

export const SCOPE_LABEL: Record<ExportScope, string> = { golf: "Golf", privat: "Privat" };
export const KIND_LABEL: Record<ExportKind, string> = { einnahmen: "Einnahmen", ausgaben: "Ausgaben" };
export const SCOPES: ExportScope[] = ["golf", "privat"];
export const KINDS: ExportKind[] = ["einnahmen", "ausgaben"];

/** Einnahmen-Kategorien Golf. Für Privat sind (noch) keine Einnahmen erfasst. */
const GOLF_INCOME: { id: string; label: string; color: string }[] = [
  { id: "goenner", label: "Gönner", color: "#d71920" },
  { id: "sponsor", label: "Sponsoren", color: "#2f6fe4" },
  { id: "partner", label: "Partner", color: "#128a76" },
  { id: "preisgeld", label: "Preisgelder", color: "#b8740a" },
  { id: "proam", label: "ProAms", color: "#5b4fcf" },
  { id: "rechnungen", label: "Weitere Rechnungen", color: "#475569" },
];

const METHOD: Record<string, string> = { twint: "TWINT", bank: "Bank", cash: "Bar", other: "Andere" };

export type ExportMember = { id: string; name: string; category: string | null };
export type ExportInvoicePayment = { date: string; amount: number; recipient: string; number: string; note: string };

export type ExportSource = {
  members: ExportMember[];
  payments: GoennerPaymentRow[];
  prizes: PrizeMoneyRow[];
  budget: BudgetEntryRow[];
  invoicePayments: ExportInvoicePayment[];
};

function emptyCategory(scope: ExportScope, kind: ExportKind, id: string, label: string, color: string): ExportCategory {
  return { key: `${scope}.${kind}.${id}`, scope, kind, id, label, color, rows: [], total: 0, months: Array(12).fill(0) };
}

const byDate = (a: ExportRow, b: ExportRow) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label, "de-CH");

export function buildExportData(year: number, src: ExportSource): ExportData {
  const cats: ExportCategory[] = [];
  const add = (c: ExportCategory) => {
    c.rows.sort(byDate);
    c.total = round(c.rows.reduce((s, r) => s + r.amount, 0));
    // Einnahmen: Monat aus dem Datum. Ausgaben haben ihre Monate schon (wiederkehrende verteilt).
    if (c.kind === "einnahmen") {
      for (const r of c.rows) {
        const m = Number(r.date.slice(5, 7)) - 1;
        if (m >= 0 && m < 12) c.months[m] += r.amount;
      }
    }
    c.months = c.months.map(round);
    cats.push(c);
  };

  // Golf · Einnahmen
  const income = new Map(GOLF_INCOME.map((c) => [c.id, emptyCategory("golf", "einnahmen", c.id, c.label, c.color)]));
  const memberById = new Map(src.members.map((m) => [m.id, m]));
  for (const p of src.payments) {
    if (!p.paid_on?.startsWith(`${year}-`)) continue;
    const m = memberById.get(p.member_id);
    const cat = m?.category === "sponsor" || m?.category === "partner" ? m.category : "goenner";
    const notes = [p.year !== year ? `für Saison ${p.year}` : "", METHOD[p.method] ?? "", p.note ?? ""].filter(Boolean);
    income.get(cat)!.rows.push({
      date: p.paid_on,
      label: m?.name ?? "Unbekannter Kontakt",
      detail: cat === "goenner" ? "Gönnerbeitrag" : cat === "sponsor" ? "Sponsoring" : "Partnerschaft",
      note: notes.join(" · "),
      amount: Number(p.amount_chf) || 0,
    });
  }
  for (const r of src.prizes) {
    if (r.year !== year) continue;
    const cat = prizeKindOf(r) === "proam" ? "proam" : "preisgeld";
    income.get(cat)!.rows.push({
      date: r.event_date,
      label: r.tournament,
      detail: [r.tour, r.placement ? `Rang ${r.placement}` : ""].filter(Boolean).join(" · "),
      note: r.note ?? "",
      amount: Number(r.amount_chf) || 0,
    });
  }
  for (const i of src.invoicePayments) {
    if (!i.date.startsWith(`${year}-`)) continue;
    income.get("rechnungen")!.rows.push({ date: i.date, label: i.recipient, detail: `Rechnung ${i.number}`, note: i.note, amount: i.amount });
  }
  income.forEach(add);

  // Ausgaben Golf und Privat, je Budget-Kategorie
  for (const scope of SCOPES) {
    const list = scope === "golf" ? GOLF_CATEGORIES : PRIVAT_CATEGORIES;
    const map = new Map(list.map((c) => [c.id, emptyCategory(scope, "ausgaben", c.id, c.label, categoryColor(c.id))]));
    const fallback = list[list.length - 1].id;
    const entries = src.budget.filter((b) => b.scope === scope);
    for (const { entry, months } of monthlyAmounts(entries, year)) {
      const amount = round(months.reduce((s, v) => s + v, 0));
      if (amount <= 0) continue;
      const active = months.filter((v) => v > 0).length;
      const recurring = entry.frequency !== "einmalig";
      const note = !recurring
        ? ""
        : entry.frequency === "monatlich"
          ? `${FREQUENCY_LABEL.monatlich}, ${active} ${active === 1 ? "Monat" : "Monate"} à CHF ${chf(Number(entry.amount_chf))}`
          : `Jährlich, CHF ${chf(Number(entry.amount_chf))} pro Jahr`;
      const date = entry.entry_date.startsWith(`${year}-`) ? entry.entry_date : `${year}-01-01`;
      const target = map.get(entry.category) ?? map.get(fallback)!;
      months.forEach((v, i) => (target.months[i] += v));
      target.rows.push({
        date,
        label: entry.label || "Ohne Beschreibung",
        detail: entry.subcategory ?? "",
        note,
        amount,
      });
    }
    map.forEach(add);
  }

  return { year, categories: cats };
}

export function round(n: number): number {
  return Math.round(n * 100) / 100;
}

/** 1’234.50 */
export function chf(amount: number): string {
  const [int, dec] = (Number.isFinite(amount) ? amount : 0).toFixed(2).split(".");
  return `${int.replace(/\B(?=(\d{3})+(?!\d))/g, "’")}.${dec}`;
}

/** 2025-03-07 → 07.03.2025 */
export function dateCh(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return d && m && y ? `${d}.${m}.${y}` : iso;
}

/** Nur die gewählten Kategorien; ohne Auswahl alle mit Einträgen. */
export function pickCategories(data: ExportData, keys: string[] | null): ExportCategory[] {
  if (!keys || keys.length === 0) return data.categories.filter((c) => c.rows.length > 0);
  const wanted = new Set(keys);
  return data.categories.filter((c) => wanted.has(c.key));
}

export type ScopeSummary = { scope: ExportScope; einnahmen: number; ausgaben: number; result: number };

export function summarize(categories: ExportCategory[]): ScopeSummary[] {
  return SCOPES.map((scope) => {
    const sum = (kind: ExportKind) => round(categories.filter((c) => c.scope === scope && c.kind === kind).reduce((s, c) => s + c.total, 0));
    const einnahmen = sum("einnahmen");
    const ausgaben = sum("ausgaben");
    return { scope, einnahmen, ausgaben, result: round(einnahmen - ausgaben) };
  }).filter((s) => categories.some((c) => c.scope === s.scope));
}

/** Dateiname aus Jahr und Auswahl, z. B. Finanzen-2025-Golf-Ausgaben-Flüge */
export function exportFileBase(year: number, categories: ExportCategory[], all: boolean): string {
  if (all || categories.length === 0) return `Finanzen-${year}`;
  if (categories.length === 1) {
    const c = categories[0];
    return `Finanzen-${year}-${SCOPE_LABEL[c.scope]}-${KIND_LABEL[c.kind]}-${slug(c.label)}`;
  }
  const scopes = [...new Set(categories.map((c) => c.scope))];
  const kinds = [...new Set(categories.map((c) => c.kind))];
  const parts = [scopes.length === 1 ? SCOPE_LABEL[scopes[0]] : "", kinds.length === 1 ? KIND_LABEL[kinds[0]] : "", "Auswahl"].filter(Boolean);
  return `Finanzen-${year}-${parts.join("-")}`;
}

function slug(s: string): string {
  return s.replace(/&/g, "und").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
}
