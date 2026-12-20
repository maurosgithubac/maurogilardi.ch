import {
  KINDS,
  KIND_LABEL,
  SCOPES,
  SCOPE_LABEL,
  round,
  summarize,
  type ExportCategory,
} from "@/lib/finance-export";
import { buildXlsx, type XlsxCell, type XlsxSheet } from "@/lib/xlsx-lite";

/**
 * Jahresexport als Excel: ein Blatt pro Kategorie plus Übersicht. Das PDF baut finance-export-pdf.ts.
 */

function todayCh(): string {
  return new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date());
}

function detailHead(c: ExportCategory): string {
  return c.kind === "ausgaben" ? "Unterkategorie" : "Details";
}

/* ---------------------------------- Excel --------------------------------- */

export async function buildExportXlsx(year: number, categories: ExportCategory[]): Promise<Buffer> {
  const overview: XlsxCell[][] = [
    [{ v: `Finanzen ${year}`, style: "title" }],
    [{ v: `Mauro Gilardi Golf · Export vom ${todayCh()} · Beträge in CHF`, style: "muted" }],
    [],
    [
      { v: "Bereich", style: "head" },
      { v: "Art", style: "head" },
      { v: "Kategorie", style: "head" },
      { v: "Einträge", style: "headRight" },
      { v: "Betrag CHF", style: "headRight" },
    ],
  ];
  for (const scope of SCOPES) {
    const inScope = categories.filter((c) => c.scope === scope);
    if (inScope.length === 0) continue;
    for (const kind of KINDS) {
      const list = inScope.filter((c) => c.kind === kind);
      if (list.length === 0) continue;
      for (const c of list) overview.push([SCOPE_LABEL[scope], KIND_LABEL[kind], c.label, c.rows.length, { v: c.total, style: "chf" }]);
      overview.push([
        { v: `Total ${SCOPE_LABEL[scope]} ${KIND_LABEL[kind]}`, style: "bold" },
        { v: "", style: "bold" },
        { v: "", style: "bold" },
        { v: "", style: "bold" },
        { v: round(list.reduce((s, c) => s + c.total, 0)), style: "chfBold" },
      ]);
    }
    overview.push([]);
  }
  const sums = summarize(categories);
  if (sums.length) {
    overview.push([{ v: "Ergebnis", style: "head" }, { v: "", style: "head" }, { v: "", style: "head" }, { v: "", style: "head" }, { v: "CHF", style: "headRight" }]);
    for (const s of sums) {
      overview.push([`${SCOPE_LABEL[s.scope]}: Einnahmen`, "", "", "", { v: s.einnahmen, style: "chf" }]);
      overview.push([`${SCOPE_LABEL[s.scope]}: Ausgaben`, "", "", "", { v: -s.ausgaben, style: "chf" }]);
      overview.push([{ v: `${SCOPE_LABEL[s.scope]}: Ergebnis`, style: "bold" }, { v: "", style: "bold" }, { v: "", style: "bold" }, { v: "", style: "bold" }, { v: s.result, style: "chfBold" }]);
    }
  }

  const sheets: XlsxSheet[] = [{ name: "Übersicht", widths: [22, 14, 32, 10, 16], rows: overview }];
  for (const c of categories) {
    const rows: XlsxCell[][] = [
      [{ v: `${SCOPE_LABEL[c.scope]} · ${KIND_LABEL[c.kind]} · ${c.label}`, style: "title" }],
      [{ v: `Jahr ${year} · ${c.rows.length} ${c.rows.length === 1 ? "Eintrag" : "Einträge"} · Beträge in CHF`, style: "muted" }],
      [],
      [
        { v: "Datum", style: "head" },
        { v: "Beschreibung", style: "head" },
        { v: detailHead(c), style: "head" },
        { v: "Bemerkung", style: "head" },
        { v: "Betrag CHF", style: "headRight" },
      ],
    ];
    for (const r of c.rows) rows.push([{ date: r.date }, r.label, r.detail, r.note, { v: r.amount, style: "chf" }]);
    if (c.rows.length === 0) rows.push([{ v: "Keine Einträge in diesem Jahr.", style: "muted" }]);
    rows.push([{ v: "Total", style: "bold" }, { v: "", style: "bold" }, { v: "", style: "bold" }, { v: "", style: "bold" }, { v: c.total, style: "chfBold" }]);
    sheets.push({
      name: `${SCOPE_LABEL[c.scope]} ${c.kind === "einnahmen" ? "Ein" : "Aus"} ${c.label}`,
      widths: [12, 46, 24, 40, 14],
      rows,
      freezeRow: 4,
    });
  }
  return buildXlsx(sheets);
}
