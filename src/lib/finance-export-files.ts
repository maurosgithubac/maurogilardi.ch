import {
  KINDS,
  KIND_LABEL,
  SCOPES,
  SCOPE_LABEL,
  chf,
  round,
  summarize,
  type ExportCategory,
  type ExportData,
  type ExportRow,
} from "@/lib/finance-export";
import { buildTournaments } from "@/lib/finance-export-tournaments";
import { buildXlsx, type XlsxCell, type XlsxSheet } from "@/lib/xlsx-lite";

/**
 * Jahresexport als Excel für die Steuern: Übersicht, Kategorien mit Unterkategorien, Turniere,
 * offene Punkte, nicht gezählte Buchungen und ein Blatt pro Kategorie. Das PDF baut finance-export-pdf.ts.
 */

type Extras = Pick<ExportData, "uncounted" | "skippedBudget">;

function todayCh(): string {
  return new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date());
}

const title = (v: string): XlsxCell[] => [{ v, style: "title" }];
const muted = (v: string): XlsxCell[] => [{ v, style: "muted" }];
const head = (...labels: string[]): XlsxCell[] => labels.map((v) => ({ v, style: /CHF|Einträge/.test(v) ? "headRight" : "head" }));
const money = (v: number): XlsxCell => ({ v: round(v), style: "chf" });
/** Summenzeile: Text, leere Zellen, Beträge */
const total = (label: string, blanks: number, ...amounts: number[]): XlsxCell[] => [
  { v: label, style: "bold" },
  ...Array.from({ length: blanks }, (): XlsxCell => ({ v: "", style: "bold" })),
  ...amounts.map((v): XlsxCell => ({ v: round(v), style: "chfBold" })),
];

/** Zeilen nach Unterkategorie, grösste Summe zuerst */
export function groupByDetail(rows: ExportRow[]): { name: string; rows: ExportRow[]; total: number }[] {
  const map = new Map<string, ExportRow[]>();
  for (const r of rows) map.set(r.detail, [...(map.get(r.detail) ?? []), r]);
  return [...map]
    .map(([name, list]) => ({ name: name || "Ohne Unterkategorie", rows: list, total: round(list.reduce((s, r) => s + r.amount, 0)) }))
    .sort((a, b) => b.total - a.total);
}

function overviewSheet(year: number, categories: ExportCategory[]): XlsxSheet {
  const rows: XlsxCell[][] = [
    title(`Finanzen ${year}`),
    muted(`Mauro Gilardi Golf · Export vom ${todayCh()} · Beträge in CHF`),
    [],
    head("Bereich", "Art", "Kategorie", "Einträge", "Betrag CHF"),
  ];
  for (const scope of SCOPES) {
    const inScope = categories.filter((c) => c.scope === scope);
    if (inScope.length === 0) continue;
    for (const kind of KINDS) {
      const list = inScope.filter((c) => c.kind === kind);
      if (list.length === 0) continue;
      for (const c of list) rows.push([SCOPE_LABEL[scope], KIND_LABEL[kind], c.label, c.rows.length, money(c.total)]);
      rows.push(total(`Total ${SCOPE_LABEL[scope]} ${KIND_LABEL[kind]}`, 3, list.reduce((s, c) => s + c.total, 0)));
    }
    rows.push([]);
  }
  // Ergebnis nur, wenn Einnahmen und Ausgaben gewählt sind
  const sums = summarize(categories).filter((s) => KINDS.every((k) => categories.some((c) => c.scope === s.scope && c.kind === k)));
  if (sums.length) {
    rows.push(head("Ergebnis", "", "", "", "CHF"));
    for (const s of sums) {
      rows.push([`${SCOPE_LABEL[s.scope]}: Einnahmen`, "", "", "", money(s.einnahmen)]);
      rows.push([`${SCOPE_LABEL[s.scope]}: Ausgaben`, "", "", "", money(-s.ausgaben)]);
      rows.push(total(`${SCOPE_LABEL[s.scope]}: Ergebnis`, 3, s.result));
    }
  }
  return { name: "Übersicht", widths: [24, 14, 32, 10, 16], rows };
}

function subcategorySheet(year: number, categories: ExportCategory[]): XlsxSheet | null {
  const list = categories.filter((c) => c.kind === "ausgaben" && c.rows.length > 0);
  if (list.length === 0) return null;
  const rows: XlsxCell[][] = [
    title(`Ausgaben ${year} nach Kategorie und Unterkategorie`),
    muted("Beträge in CHF"),
    [],
    head("Bereich", "Kategorie", "Unterkategorie", "Einträge", "Betrag CHF"),
  ];
  for (const c of list) {
    for (const g of groupByDetail(c.rows)) rows.push([SCOPE_LABEL[c.scope], c.label, g.name, g.rows.length, money(g.total)]);
    rows.push(total(`Total ${c.label}`, 3, c.total));
  }
  return { name: "Kategorien", widths: [26, 30, 32, 10, 16], rows, freezeRow: 4 };
}

function tournamentSheets(year: number, categories: ExportCategory[]): XlsxSheet[] {
  const { blocks, open, general } = buildTournaments(categories);
  if (blocks.length === 0) return [];
  const used = categories.filter((c) => blocks.some((b) => c.scope === "golf" && c.kind === "ausgaben" && b.byCategory.has(c.label))).map((c) => c.label);
  const openSum = open.reduce((s, l) => s + l.row.amount, 0);
  const sum = (f: (b: (typeof blocks)[number]) => number) => blocks.reduce((s, b) => s + f(b), 0);

  const rows: XlsxCell[][] = [
    title(`Turniere ${year}`),
    muted("Gemeinsame Reisen mit mehreren Turnieren stehen in einer Zeile. Einnahmen = Preisgelder und ProAms."),
    [],
    [
      ...head("Beginn", "Turnier / Reise", "Gespielte Turniere", "Einnahmen CHF", "Ausgaben CHF", "Ergebnis CHF"),
      ...used.map((v): XlsxCell => ({ v, style: "headRight" })),
    ],
  ];
  for (const b of blocks) {
    rows.push([{ date: b.start }, b.name, b.events.join(", "), money(b.income), money(b.expense), money(b.result), ...used.map((c): XlsxCell => (b.byCategory.has(c) ? money(b.byCategory.get(c)!) : null))]);
  }
  rows.push(total("Total Turniere", 2, sum((b) => b.income), sum((b) => b.expense), sum((b) => b.result), ...used.map((c) => sum((b) => b.byCategory.get(c) ?? 0))));
  rows.push([]);
  rows.push(["Turnier noch offen (siehe «Zu klären»)", "", "", "", money(openSum)]);
  rows.push(["Ohne Turnier (Training, Ausbildung, Allgemeines)", "", "", "", money(general)]);
  rows.push(total("Total Golf Ausgaben", 3, sum((b) => b.expense) + openSum + general));

  const detail: XlsxCell[][] = [
    title(`Turniere ${year}: alle Einträge`),
    muted("Ausgaben mit Minus"),
    [],
    head("Datum", "Kategorie", "Beschreibung", "Details", "Bemerkung", "Betrag CHF"),
  ];
  for (const b of blocks) {
    detail.push([{ v: b.name, style: "bold" }, ...Array.from({ length: 5 }, (): XlsxCell => ({ v: "", style: "bold" }))]);
    for (const { category, row } of b.lines) {
      detail.push([{ date: row.date }, category.label, row.label, row.detail, row.note, money(category.kind === "ausgaben" ? -row.amount : row.amount)]);
    }
    detail.push(total("Ergebnis", 4, b.result));
    detail.push([]);
  }
  return [
    { name: "Turniere", widths: [14, 30, 52, 16, 16, 16, ...used.map((c) => Math.max(14, c.length + 2))], rows, freezeRow: 4 },
    { name: "Turniere Details", widths: [14, 26, 38, 26, 56, 14], rows: detail, freezeRow: 4 },
  ];
}

/** Was vor der Steuererklärung noch geklärt werden muss */
function openPointsSheet(year: number, categories: ExportCategory[], extras: Extras): XlsxSheet | null {
  const rows: XlsxCell[][] = [];
  const golf = categories.filter((c) => c.scope === "golf");
  const has = (label: string) => golf.find((c) => c.kind === "ausgaben" && c.label === label);

  const car = has("Auto");
  const running = car ? round(car.rows.filter((r) => !/parkieren/i.test(r.detail)).reduce((s, r) => s + r.amount, 0)) : 0;
  if (has("Kilometer (Fahrtenbuch)") && running > 0) {
    rows.push([null, "Auto", "Autokosten neben der Kilometerpauschale", "Leasing, Versicherung, Service und Vignette stehen zusätzlich zu den Kilometern. Mit dem Treuhänder klären, ob beides geht und wie hoch der Privatanteil ist.", money(running)]);
  }
  if (golf.some((c) => c.kind === "ausgaben")) {
    for (const r of extras.uncounted.filter((x) => x.amount < 0)) {
      rows.push([{ date: r.date }, r.detail, r.label, "Rückzahlung zählt nicht mit, die Ausgabe dazu schon. Absicht?", money(r.amount)]);
    }
    for (const r of extras.skippedBudget) {
      rows.push([{ date: r.date }, "Budget", r.label, "Steht nur im Budget, nicht bei den Ausgaben, und fehlt darum in diesem Export.", money(r.amount)]);
    }
  }
  const hinted = golf.flatMap((c) =>
    c.rows
      .map((r) => ({ c, r, text: [r.hint, r.tournamentOpen ? "Turnier zuordnen" : ""].filter(Boolean).join(" · ") }))
      .filter((x) => x.text),
  );
  hinted.sort((a, b) => a.r.date.localeCompare(b.r.date));
  for (const { c, r, text } of hinted) rows.push([{ date: r.date }, c.label, r.label, text, money(r.amount)]);
  if (rows.length === 0) return null;
  return {
    name: "Zu klären",
    widths: [12, 28, 44, 70, 14],
    rows: [title(`Zu klären ${year}`), muted(`${rows.length} Punkte vor der Steuererklärung`), [], head("Datum", "Kategorie", "Beschreibung", "Was ist offen", "Betrag CHF"), ...rows],
    freezeRow: 4,
  };
}

function uncountedSheet(year: number, categories: ExportCategory[], extras: Extras): XlsxSheet | null {
  if (extras.uncounted.length === 0 || !categories.some((c) => c.scope === "golf" && c.kind === "ausgaben")) return null;
  return {
    name: "Nicht gezählt",
    widths: [12, 40, 34, 70, 14],
    rows: [
      title(`Nicht gezählt ${year}`),
      muted("Golf-Buchungen, die in keinem Total stecken, zum Beispiel Benzin (Kilometerpauschale) und Essen (Tagespauschale)"),
      [],
      head("Datum", "Beschreibung", "Kategorie", "Bemerkung", "Betrag CHF"),
      ...extras.uncounted.map((r): XlsxCell[] => [{ date: r.date }, r.label, r.detail, r.note, money(r.amount)]),
      total("Total", 3, extras.uncounted.reduce((s, r) => s + r.amount, 0)),
    ],
    freezeRow: 4,
  };
}

function categorySheet(year: number, c: ExportCategory): XlsxSheet {
  const withTournament = c.rows.some((r) => r.tournament);
  const columns = ["Datum", "Beschreibung", c.kind === "ausgaben" ? "Unterkategorie" : "Details", ...(withTournament ? ["Turnier"] : []), "Bemerkung"];
  const blanks = columns.length - 1;
  const line = (r: ExportRow): XlsxCell[] => [{ date: r.date }, r.label, r.detail, ...(withTournament ? [r.tournament ?? ""] : []), r.note, money(r.amount)];
  const rows: XlsxCell[][] = [
    title(`${SCOPE_LABEL[c.scope]} · ${KIND_LABEL[c.kind]} · ${c.label}`),
    muted(`Jahr ${year} · ${c.rows.length} ${c.rows.length === 1 ? "Eintrag" : "Einträge"} · CHF ${chf(c.total)}`),
    [],
    head(...columns, "Betrag CHF"),
  ];
  const groups = c.kind === "ausgaben" ? groupByDetail(c.rows) : [];
  if (groups.length > 1) {
    for (const g of groups) {
      for (const r of g.rows) rows.push(line(r));
      rows.push(total(`Zwischentotal ${g.name}`, blanks, g.total));
      rows.push([]);
    }
  } else {
    for (const r of c.rows) rows.push(line(r));
  }
  if (c.rows.length === 0) rows.push(muted("Keine Einträge in diesem Jahr."));
  rows.push(total("Total", blanks, c.total));
  return {
    name: `${SCOPE_LABEL[c.scope]} ${c.kind === "einnahmen" ? "Ein" : "Aus"} ${c.label}`,
    widths: [12, 46, 26, ...(withTournament ? [28] : []), 60, 14],
    rows,
    freezeRow: 4,
  };
}

export async function buildExportXlsx(year: number, categories: ExportCategory[], extras: Extras): Promise<Buffer> {
  const sheets = [
    overviewSheet(year, categories),
    subcategorySheet(year, categories),
    ...tournamentSheets(year, categories),
    openPointsSheet(year, categories, extras),
    uncountedSheet(year, categories, extras),
    ...categories.map((c) => categorySheet(year, c)),
  ].filter((s): s is XlsxSheet => s !== null);
  return buildXlsx(sheets);
}
