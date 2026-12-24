/**
 * Ausgaben im Admin: einzelne Buchungen (Bank, Kreditkarte) mit Kategorie, Tags,
 * Fix/Variabel und Golf/Privat/Gemischt. Reine Daten und Hilfsfunktionen.
 */

export type ExpenseArea = "golf" | "privat" | "gemischt";
export type CategoryArea = ExpenseArea | "ausgeschlossen";
export type CostType = "fix" | "variabel";

export type ExpenseRow = {
  id: string;
  booked_on: string; // YYYY-MM-DD
  source: string;
  description: string;
  merchant: string;
  amount_chf: number; // Ausgabe positiv, Rückerstattung negativ
  original_amount: number | null;
  original_currency: string | null;
  area: ExpenseArea;
  cost_type: CostType;
  category: string;
  subcategory: string;
  tags: string[];
  counted: boolean;
  reviewed: boolean;
  note: string;
};

export type ExpenseCategory = { id: string; name: string; area: CategoryArea; color: string; sort: number };
export type ExpenseTag = { id: string; name: string; color: string };

export const EXPENSE_COLUMNS =
  "id,booked_on,source,description,merchant,amount_chf,original_amount,original_currency,area,cost_type,category,subcategory,tags,counted,reviewed,note";

export const AREA_LABEL: Record<CategoryArea, string> = {
  golf: "Golf",
  privat: "Privat",
  gemischt: "Gemischt",
  ausgeschlossen: "Nicht gezählt",
};

export const COST_LABEL: Record<CostType, string> = { fix: "Fix", variabel: "Variabel" };

/**
 * Pauschalen (Kilometer, Verpflegung) sind berechnete Buchungen mit dieser Quelle.
 * In den Kennzahlen zählen sie als ein Punkt, nach Kategorie bleiben sie getrennt.
 */
export const FLAT_RATE_SOURCE = "Pauschale";

export const MONTHS = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];

/** Ruhige Farbpalette für neue Tags und Kategorien (weisse Schrift gut lesbar). */
export const PALETTE = ["#d71920", "#1f6fb2", "#2a7f8f", "#3f5f2a", "#c2571a", "#6b2a7a", "#2b2f6b", "#5a4632", "#35607a", "#8a3a6a", "#555555", "#7a6a2a"];

export const isArea = (v: unknown): v is ExpenseArea => v === "golf" || v === "privat" || v === "gemischt";
export const isCategoryArea = (v: unknown): v is CategoryArea => isArea(v) || v === "ausgeschlossen";
export const isCostType = (v: unknown): v is CostType => v === "fix" || v === "variabel";
export const isColor = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);
export const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

/** Tag-Namen säubern: getrimmt, ohne doppelte, max. 40 Zeichen. */
export function cleanTags(v: unknown): string[] | null {
  if (!Array.isArray(v)) return null;
  const out: string[] = [];
  for (const t of v) {
    const name = String(t ?? "").trim().slice(0, 40);
    if (name && !out.includes(name)) out.push(name);
  }
  return out.slice(0, 30);
}

/**
 * Felder, die in einer Buchung geändert werden dürfen. Unbekannte oder ungültige Felder fallen weg.
 * Gibt null zurück, wenn nichts Gültiges übrig bleibt.
 */
export function pickExpensePatch(b: Record<string, unknown>): Record<string, unknown> | null {
  const patch: Record<string, unknown> = {};
  if ("area" in b && isArea(b.area)) patch.area = b.area;
  if ("cost_type" in b && isCostType(b.cost_type)) patch.cost_type = b.cost_type;
  if ("category" in b && typeof b.category === "string") patch.category = b.category.trim().slice(0, 60);
  if ("subcategory" in b && typeof b.subcategory === "string") patch.subcategory = b.subcategory.trim().slice(0, 80);
  if ("merchant" in b && typeof b.merchant === "string") patch.merchant = b.merchant.trim().slice(0, 120);
  if ("note" in b && typeof b.note === "string") patch.note = b.note.trim().slice(0, 300);
  if ("counted" in b && typeof b.counted === "boolean") patch.counted = b.counted;
  if ("reviewed" in b && typeof b.reviewed === "boolean") patch.reviewed = b.reviewed;
  if ("tags" in b) {
    const tags = cleanTags(b.tags);
    if (tags) patch.tags = tags;
  }
  return Object.keys(patch).length ? patch : null;
}
