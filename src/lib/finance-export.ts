/**
 * Jahresexport Finanzen: Golf und Privat, je Einnahmen und Ausgaben, je Kategorie.
 * Reine Funktionen (Server und Client). Die Daten lädt finance-export-load.ts.
 *
 * Zuordnung zum Jahr (wie im Budget):
 * - Gönner-, Sponsoren- und Partnerzahlungen nach Zahlungsdatum (Geld auf dem Konto)
 * - Preisgelder und ProAms nach Turnierjahr
 * - Freie Rechnungen (ohne Gönner-Kontakt) nach Zahlungsdatum
 * - Ausgaben: aus den Buchungen der Ausgabenseite (expense_transactions), sobald es für das Jahr welche gibt.
 *   Es zählen nur Buchungen mit «gezählt». Das Budget bleibt dann draussen, sonst zählte vieles doppelt.
 * - Jahre ohne Buchungen: aus dem Budget, einmalige im Buchungsjahr, wiederkehrende mit dem Anteil aufs Jahr
 */
import { FREQUENCY_LABEL, GOLF_CATEGORIES, PRIVAT_CATEGORIES, categoryColor, monthlyAmounts, type BudgetEntryRow } from "@/lib/budget";
import { FLAT_RATE_SOURCE, type ExpenseCategory, type ExpenseRow } from "@/lib/expenses";
import { tournamentForDate, tournamentFromTags, tournamentIsOpen, tripStarts } from "@/lib/finance-export-tournaments";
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
  /** Turnier oder Turnierreise */
  tournament?: string | null;
  /** Startgeld, Flug usw. ohne Turnier: noch zuordnen */
  tournamentOpen?: boolean;
  /** Berechnete Pauschale (Kilometer, Verpflegung) */
  flatRate?: boolean;
  /** Vor der Steuererklärung anschauen */
  hint?: string;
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

export type ExportData = {
  year: number;
  categories: ExportCategory[];
  /** Woher die Ausgaben kommen */
  expenseSource: "buchungen" | "budget";
  /** Golf-Buchungen, die bewusst nicht gezählt werden (z. B. Benzin wegen Kilometerpauschale) */
  uncounted: ExportRow[];
  /** Einmalige Budget-Einträge des Jahres, die wegen der Buchungen nicht im Export sind */
  skippedBudget: ExportRow[];
};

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
  expenses: ExpenseRow[];
  expenseCategories: ExpenseCategory[];
};

function emptyCategory(scope: ExportScope, kind: ExportKind, id: string, label: string, color: string): ExportCategory {
  return { key: `${scope}.${kind}.${id}`, scope, kind, id, label, color, rows: [], total: 0, months: Array(12).fill(0) };
}

const byDate = (a: ExportRow, b: ExportRow) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label, "de-CH");

/** «Kilometer (Fahrtenbuch)» → kilometer_fahrtenbuch */
function categoryId(name: string): string {
  const id = name
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .normalize("NFD")
    .replace(/[^a-z]+/g, "_")
    .replace(/^_|_$/g, "");
  return id || "ohne_kategorie";
}

/** Bei manchen Bankbuchungen steht nur die Auftragsart statt des Empfängers. */
const GENERIC_MERCHANT = /^(mobile-app-auftrag|e-banking-auftrag|zahlungsauftrag)?$/i;

function expenseToRow(e: ExpenseRow): ExportRow {
  const flatRate = e.source === FLAT_RATE_SOURCE;
  const foreign = e.original_amount && e.original_currency && e.original_currency !== "CHF" ? `${e.original_currency} ${chf(e.original_amount)}` : "";
  const hints = [
    !e.reviewed ? "Noch nicht geprüft" : "",
    /^offen/i.test(e.note) ? e.note : "",
    /anlage/i.test(e.note) ? "Anschaffung: abschreiben statt ganz abziehen?" : "",
  ].filter(Boolean);
  const merchant = e.merchant.trim();
  return {
    date: e.booked_on,
    label: GENERIC_MERCHANT.test(merchant) ? e.subcategory || e.category || "Ohne Beschreibung" : merchant,
    detail: e.subcategory,
    note: [flatRate ? e.description : e.source, foreign, e.note].filter(Boolean).join(" · "),
    amount: e.amount_chf,
    tournament: tournamentFromTags(e.tags),
    tournamentOpen: tournamentIsOpen(e.category, e.tags),
    flatRate,
    hint: hints.join(" · "),
  };
}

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
  const expenses = src.expenses.filter((e) => e.booked_on.startsWith(`${year}-`));
  const trips = tripStarts(expenses);
  for (const r of src.prizes) {
    if (r.year !== year) continue;
    const cat = prizeKindOf(r) === "proam" ? "proam" : "preisgeld";
    income.get(cat)!.rows.push({
      date: r.event_date,
      label: r.tournament,
      detail: [r.tour, r.placement ? `Rang ${r.placement}` : ""].filter(Boolean).join(" · "),
      note: r.note ?? "",
      amount: Number(r.amount_chf) || 0,
      tournament: tournamentForDate(r.event_date, trips),
      hint: /bitte prüfen/i.test(r.note ?? "") ? "Turnier nach Datum zugeordnet" : !r.placement && !r.note && r.tournament === r.tour ? "Kein Turniername: wirklich Preisgeld?" : "",
    });
  }
  for (const i of src.invoicePayments) {
    if (!i.date.startsWith(`${year}-`)) continue;
    income.get("rechnungen")!.rows.push({ date: i.date, label: i.recipient, detail: `Rechnung ${i.number}`, note: i.note, amount: i.amount });
  }
  income.forEach(add);

  // Ausgaben aus den Buchungen, je Kategorie der Ausgabenseite
  if (expenses.length > 0) {
    const defs = new Map(src.expenseCategories.map((c) => [c.name, c]));
    for (const scope of SCOPES) {
      const map = new Map<string, ExportCategory>();
      // «Gemischt» gehört zu keiner Seite, bis es aufgeteilt ist: solche Buchungen stehen bei «nicht gezählt».
      for (const e of expenses.filter((x) => x.counted && x.area === scope)) {
        const name = e.category || "Ohne Kategorie";
        let c = map.get(name);
        if (!c) {
          c = emptyCategory(scope, "ausgaben", categoryId(name), name, defs.get(name)?.color ?? "#6b7077");
          map.set(name, c);
        }
        c.rows.push(expenseToRow(e));
        c.months[Number(e.booked_on.slice(5, 7)) - 1] += e.amount_chf;
      }
      const sort = (c: ExportCategory) => defs.get(c.label)?.sort ?? 9999;
      [...map.values()].sort((a, b) => sort(a) - sort(b)).forEach(add);
    }
    const uncounted = expenses
      .filter((e) => (!e.counted && e.area === "golf") || e.area === "gemischt")
      .map((e) => ({ ...expenseToRow(e), detail: [e.category, e.subcategory].filter(Boolean).join(" · ") }))
      .sort(byDate);
    const skippedBudget = src.budget
      .filter((b) => b.frequency === "einmalig" && b.entry_date.startsWith(`${year}-`))
      .map((b) => ({ date: b.entry_date, label: b.label || "Ohne Beschreibung", detail: b.subcategory ?? "", note: "Budget", amount: Number(b.amount_chf) || 0 }))
      .sort(byDate);
    return { year, categories: cats, expenseSource: "buchungen", uncounted, skippedBudget };
  }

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

  return { year, categories: cats, expenseSource: "budget", uncounted: [], skippedBudget: [] };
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
