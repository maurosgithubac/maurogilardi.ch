import fs from "fs/promises";
import path from "path";
import chromium from "@sparticuz/chromium";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import puppeteer from "puppeteer-core";
import {
  KINDS,
  KIND_LABEL,
  SCOPES,
  SCOPE_LABEL,
  chf,
  dateCh,
  round,
  summarize,
  type ExportCategory,
  type ExportRow,
  type ExportScope,
  type ScopeSummary,
} from "@/lib/finance-export";
import { groupByDetail } from "@/lib/finance-export-files";
import { buildTournaments } from "@/lib/finance-export-tournaments";

/**
 * Jahresexport als PDF im Brand-Design.
 * Deckblatt (randlos, Foto) und Inhalt werden getrennt gedruckt und mit pdf-lib zusammengefügt;
 * die Fusszeile mit Seitenzahl schreibt pdf-lib, damit das Deckblatt ohne Fusszeile bleibt.
 * Pro Zeile nur Datum, Name/Beschreibung und Betrag: die Kategorie sagt schon, worum es geht.
 */

const RED = "#d71920";
const INK = "#0e0e0f";
const MONTHS = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];

type Assets = { photo: string; logoNeg: string; playfairRegular: string; playfairBold: string };

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function todayCh(): string {
  return new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date());
}

async function dataUri(rel: string, mime: string): Promise<string> {
  const buf = await fs.readFile(path.join(process.cwd(), "public", rel));
  return `data:${mime};base64,${buf.toString("base64")}`;
}

/** Ganze Franken mit Tausender-Apostroph, für grosse Zahlen */
function chf0(n: number): string {
  return Math.round(n).toString().replace("-", "−").replace(/\B(?=(\d{3})+(?!\d))/g, "’");
}

function signed(n: number): string {
  return n > 0 ? `+${chf0(n)}` : chf0(n);
}

function pct(part: number, whole: number): string {
  if (whole <= 0) return "0 %";
  const v = (part / whole) * 100;
  return `${v < 1 && v > 0 ? "<1" : Math.round(v)} %`;
}

function fontFaces(a: Assets): string {
  return `@font-face { font-family: "Playfair Display"; font-weight: 400; src: url(${a.playfairRegular}) format("truetype"); }
  @font-face { font-family: "Playfair Display"; font-weight: 700; src: url(${a.playfairBold}) format("truetype"); }`;
}

const BASE_CSS = `
  :root { --ink:${INK}; --ink-2:#34332f; --muted:#7a776f; --line:#e6e2da; --paper:#ffffff; --warm:#f5f2ec; --red:${RED}; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: var(--paper); }
  body { color: var(--ink); font-family: Helvetica, Arial, "Liberation Sans", sans-serif; font-size: 9.5pt; line-height: 1.4;
    -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .serif { font-family: "Playfair Display", Georgia, serif; }
  .num { font-variant-numeric: tabular-nums; }
  .eyebrow { font-size: 7.5pt; font-weight: 700; letter-spacing: .22em; text-transform: uppercase; color: var(--red); }
`;

/** Welche Arten sind in einem Bereich gewählt? Ergebnis nur zeigen, wenn beides drin ist. */
function kindsIn(categories: ExportCategory[], scope: ExportScope): { inc: boolean; exp: boolean } {
  const list = categories.filter((c) => c.scope === scope);
  return { inc: list.some((c) => c.kind === "einnahmen"), exp: list.some((c) => c.kind === "ausgaben") };
}

/* --------------------------------- Deckblatt -------------------------------- */

function coverHtml(year: number, categories: ExportCategory[], subtitle: string, a: Assets): string {
  const y = String(year);
  const kpis = summarize(categories)
    .map((s) => {
      const k = kindsIn(categories, s.scope);
      const body =
        k.inc && k.exp
          ? `<div class="kpi-row"><span>Einnahmen</span><b class="num">${chf0(s.einnahmen)}</b></div>
        <div class="kpi-row"><span>Ausgaben</span><b class="num">${chf0(s.ausgaben)}</b></div>
        <div class="kpi-res"><span>Ergebnis</span><b class="num ${s.result < 0 ? "neg" : ""}">${signed(s.result)}</b></div>`
          : `<div class="kpi-res"><span>${k.inc ? "Einnahmen" : "Ausgaben"}</span><b class="num">${chf0(k.inc ? s.einnahmen : s.ausgaben)}</b></div>`;
      return `<div class="kpi"><div class="kpi-scope">${SCOPE_LABEL[s.scope]}</div>${body}</div>`;
    })
    .join("");
  const sums = summarize(categories);
  return `<!DOCTYPE html><html lang="de-CH"><head><meta charset="utf-8"><style>
  ${fontFaces(a)}
  @page { size: A4; margin: 0; }
  ${BASE_CSS}
  .cover { position: relative; width: 210mm; height: 297mm; overflow: hidden; background: #0a0a0b; color: #fff; }
  .bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 60% 20%; }
  .shade { position: absolute; inset: 0;
    background:
      linear-gradient(180deg, rgba(10,10,11,.55) 0%, rgba(10,10,11,0) 20%, rgba(10,10,11,0) 30%, rgba(10,10,11,.9) 49%, #0a0a0b 64%),
      linear-gradient(90deg, rgba(10,10,11,.55) 0%, rgba(10,10,11,0) 55%); }
  .top { position: absolute; top: 16mm; left: 16mm; right: 16mm; display: flex; justify-content: space-between; align-items: center; }
  .top img { height: 13mm; }
  .chip { font-size: 7pt; font-weight: 700; letter-spacing: .24em; text-transform: uppercase; border: 1px solid rgba(255,255,255,.55); padding: 2.2mm 3.6mm; border-radius: 99px; }
  .hero { position: absolute; left: 16mm; right: 16mm; top: 150mm; }
  .hero .eyebrow { color: #fff; opacity: .9; }
  .hero .eyebrow i { display: inline-block; width: 10mm; height: 2px; background: var(--red); vertical-align: middle; margin-right: 3mm; }
  .year { font-family: "Playfair Display", Georgia, serif; font-weight: 700; font-size: 128pt; line-height: .82; letter-spacing: -.035em; margin: 4mm 0 0 -1.5mm; }
  .year span { color: var(--red); }
  .claim { margin-top: 5mm; font-size: 11pt; color: rgba(255,255,255,.78); letter-spacing: .01em; }
  .kpis { position: absolute; left: 16mm; right: 16mm; bottom: 24mm; display: grid; grid-template-columns: repeat(${Math.max(1, sums.length)}, 1fr); gap: 10mm; }
  .kpi { border-top: 2px solid var(--red); padding-top: 4mm; }
  .kpi-scope { font-family: "Playfair Display", Georgia, serif; font-size: 17pt; font-weight: 700; margin-bottom: 2.5mm; }
  .kpi-row, .kpi-res { display: flex; justify-content: space-between; align-items: baseline; padding: 1.2mm 0; }
  .kpi-row span, .kpi-res span { font-size: 7.5pt; letter-spacing: .16em; text-transform: uppercase; color: rgba(255,255,255,.62); }
  .kpi-row b { font-size: 12pt; font-weight: 400; }
  .kpi-res { border-top: 1px solid rgba(255,255,255,.22); margin-top: 1.5mm; padding-top: 2.4mm; }
  .kpi-res b { font-family: "Playfair Display", Georgia, serif; font-size: 22pt; font-weight: 700; }
  .kpi-res b.neg { color: #ff5a5f; }
  .foot { position: absolute; left: 16mm; right: 16mm; bottom: 10mm; display: flex; justify-content: space-between; font-size: 7pt; letter-spacing: .14em; text-transform: uppercase; color: rgba(255,255,255,.5); }
  </style></head><body>
  <section class="cover">
    <img class="bg" src="${a.photo}" alt="">
    <div class="shade"></div>
    <div class="top"><img src="${a.logoNeg}" alt="Mauro Gilardi"><span class="chip">Jahresexport</span></div>
    <div class="hero">
      <div class="eyebrow"><i></i>Finanzen</div>
      <div class="year">${y.slice(0, 2)}<span>${y.slice(2)}</span></div>
      <div class="claim">${esc(subtitle)}</div>
    </div>
    <div class="kpis">${kpis}</div>
    <div class="foot"><span>Mauro Gilardi Golf · Swiss PGA Professional</span><span>Beträge in CHF · ${todayCh()}</span></div>
  </section>
  </body></html>`;
}

/* --------------------------------- Diagramme -------------------------------- */

function niceMax(v: number): number {
  if (v <= 0) return 1000;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

function kLabel(v: number): string {
  if (v === 0) return "0";
  return v >= 1000 ? `${(v / 1000).toLocaleString("de-CH", { maximumFractionDigits: 1 })}k` : String(v);
}

/** Monatsbalken: Einnahmen rot, Ausgaben schwarz */
function monthChart(income: number[], expense: number[]): string {
  const W = 700, H = 210, L = 40, R = 6, T = 8, B = 24;
  const max = niceMax(Math.max(...income, ...expense));
  const pw = W - L - R, ph = H - T - B, band = pw / 12, bw = band * 0.3;
  const y = (v: number) => T + ph - (v / max) * ph;
  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const v = max * f, yy = y(v);
      return `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="${f === 0 ? INK : "#e6e2da"}" stroke-width="${f === 0 ? 1 : 0.6}"/>
        <text x="${L - 6}" y="${yy + 3}" text-anchor="end" font-size="8" fill="#7a776f">${kLabel(v)}</text>`;
    })
    .join("");
  const bars = MONTHS.map((m, i) => {
    const x0 = L + band * i + (band - bw * 2 - 2) / 2;
    const hasInc = income.some((v) => v > 0);
    const inc = income[i], exp = expense[i];
    return `${hasInc ? `<rect x="${x0}" y="${y(inc)}" width="${bw}" height="${Math.max(0, T + ph - y(inc))}" fill="${RED}" rx="1"/>` : ""}
      <rect x="${hasInc ? x0 + bw + 2 : x0 + bw / 2 + 1}" y="${y(exp)}" width="${bw}" height="${Math.max(0, T + ph - y(exp))}" fill="${INK}" rx="1"/>
      <text x="${L + band * i + band / 2}" y="${H - 7}" text-anchor="middle" font-size="8" fill="#7a776f">${m}</text>`;
  }).join("");
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" font-family="Helvetica, Arial, sans-serif">${grid}${bars}</svg>`;
}

/** Ring mit Anteilen je Kategorie */
function donut(list: ExportCategory[], total: number, label: string): string {
  const S = 180, cx = S / 2, cy = S / 2, r = 70, w = 22;
  let a0 = -Math.PI / 2;
  const parts = list
    .filter((c) => c.total > 0)
    .map((c) => {
      const frac = c.total / total;
      if (frac >= 0.9999) return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${c.color}" stroke-width="${w}"/>`;
      const a1 = a0 + frac * Math.PI * 2;
      const large = a1 - a0 > Math.PI ? 1 : 0;
      const p = `M ${cx + r * Math.cos(a0)} ${cy + r * Math.sin(a0)} A ${r} ${r} 0 ${large} 1 ${cx + r * Math.cos(a1)} ${cy + r * Math.sin(a1)}`;
      a0 = a1;
      return `<path d="${p}" fill="none" stroke="${c.color}" stroke-width="${w}"/>`;
    })
    .join("");
  return `<svg viewBox="0 0 ${S} ${S}" width="34mm" height="34mm" style="flex:none" font-family="Helvetica, Arial, sans-serif">
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#f0ede7" stroke-width="${w}"/>${parts}
    <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="9" letter-spacing="1.5" fill="#7a776f">${esc(label.toUpperCase())}</text>
    <text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="19" font-weight="700" font-family="Playfair Display, Georgia, serif" fill="${INK}">${chf0(total)}</text>
  </svg>`;
}

function ranking(list: ExportCategory[], total: number): string {
  const sorted = [...list].filter((c) => c.total > 0).sort((a, b) => b.total - a.total);
  const max = sorted[0]?.total ?? 1;
  return sorted
    .map(
      (c) => `<div class="rk">
        <div class="rk-top"><span class="rk-l"><i style="background:${c.color}"></i>${esc(c.label)}</span><span class="rk-a num">${chf0(c.total)}<em>${pct(c.total, total)}</em></span></div>
        <div class="rk-bar"><b style="width:${(c.total / max) * 100}%;background:${c.color}"></b></div>
      </div>`,
    )
    .join("");
}

/* ----------------------------------- Inhalt --------------------------------- */

function overview(scope: ExportScope, cats: ExportCategory[], sum: ScopeSummary, year: number, index: number): string {
  const inc = cats.filter((c) => c.kind === "einnahmen");
  const exp = cats.filter((c) => c.kind === "ausgaben");
  const months = (list: ExportCategory[]) => Array.from({ length: 12 }, (_, i) => list.reduce((s, c) => s + (c.months[i] ?? 0), 0));
  const hasInc = inc.length > 0, hasExp = exp.length > 0;
  const best = (() => {
    const net = months(inc).map((v, i) => v - months(exp)[i]);
    const top = Math.max(...net);
    return top > 0 ? MONTHS[net.indexOf(top)] : null;
  })();
  const nInc = inc.reduce((s, c) => s + c.rows.length, 0);
  const nExp = exp.reduce((s, c) => s + c.rows.length, 0);
  let tiles: string;
  if (hasInc && hasExp) {
    tiles = `<div class="tile t-inc"><span>Einnahmen</span><b class="serif num">${chf0(sum.einnahmen)}</b><em>${nInc} Zahlungen</em></div>
      <div class="tile t-exp"><span>Ausgaben</span><b class="serif num">${chf0(sum.ausgaben)}</b><em>${nExp} Posten</em></div>
      <div class="tile t-res ${sum.result < 0 ? "neg" : ""}"><span>Ergebnis</span><b class="serif num">${signed(sum.result)}</b><em>${best ? `Stärkster Monat: ${best}` : "CHF"}</em></div>`;
  } else {
    // Nur eine Art gewählt: kein Ergebnis, dafür Anzahl und grösster Posten
    const list = hasInc ? inc : exp;
    const total = hasInc ? sum.einnahmen : sum.ausgaben;
    const n = hasInc ? nInc : nExp;
    const top = list.flatMap((c) => c.rows).sort((x, y) => y.amount - x.amount)[0];
    tiles = `<div class="tile ${hasInc ? "t-inc" : "t-exp"}"><span>${hasInc ? "Einnahmen" : "Ausgaben"}</span><b class="serif num">${chf0(total)}</b><em>CHF</em></div>
      <div class="tile"><span>${hasInc ? "Zahlungen" : "Posten"}</span><b class="serif num">${n}</b><em>Ø CHF ${chf0(n ? total / n : 0)}</em></div>
      <div class="tile t-res"><span>${hasInc ? "Grösste Zahlung" : "Grösster Posten"}</span><b class="serif num">${top ? chf0(top.amount) : "–"}</b><em>${top ? esc(top.label.length > 34 ? `${top.label.slice(0, 33)}…` : top.label) : ""}</em></div>`;
  }
  return `<section class="page ov">
    <div class="ov-head">
      <div><div class="eyebrow">${String(index).padStart(2, "0")} · Finanzen ${year}</div><h1 class="serif">${SCOPE_LABEL[scope]}<span>.</span></h1></div>
      <p>Das Jahr auf einen Blick</p>
    </div>
    <div class="tiles">${tiles}</div>
    <div class="panel">
      <div class="panel-head"><h2 class="serif">Monat für Monat</h2>
        <div class="legend">${hasInc ? `<span><i style="background:${RED}"></i>Einnahmen</span>` : ""}${hasExp ? `<span><i style="background:${INK}"></i>Ausgaben</span>` : ""}</div></div>
      ${monthChart(months(inc), months(exp))}
    </div>
    <div class="split">
      ${hasInc ? `<div class="panel"><div class="panel-head"><h2 class="serif">Woher das Geld kommt</h2></div>${ranking(inc, sum.einnahmen)}</div>` : ""}
      ${hasExp ? `<div class="panel"><div class="panel-head"><h2 class="serif">Wohin das Geld geht</h2></div>
        <div class="donut-wrap">${donut(exp, sum.ausgaben, "Ausgaben")}<div class="donut-legend">${[...exp]
          .filter((c) => c.total > 0)
          .sort((a, b) => b.total - a.total)
          .slice(0, 8)
          .map((c) => `<div><i style="background:${c.color}"></i><span>${esc(c.label)}</span><b class="num">${pct(c.total, sum.ausgaben)}</b></div>`)
          .join("")}</div></div></div>` : ""}
    </div>
  </section>`;
}

function categoryBlock(c: ExportCategory, kindTotal: number): string {
  const line = (r: ExportRow) => `<tr><td class="d num">${esc(dateCh(r.date))}</td><td class="l">${esc(r.label)}</td><td class="a num">${chf(r.amount)}</td></tr>`;
  const groups = c.kind === "ausgaben" ? groupByDetail(c.rows) : [];
  // Ausgaben nach Unterkategorie mit Zwischentotal, sonst einfache Liste
  const rows =
    groups.length > 1
      ? groups.map((g) => `<tr class="sub"><td colspan="2">${esc(g.name)}</td><td class="a num">${chf(g.total)}</td></tr>${g.rows.map(line).join("")}`).join("")
      : c.rows.map(line).join("");
  return `<section class="cat" style="--c:${c.color}">
    <div class="cat-head">
      <div class="cat-t"><h3 class="serif">${esc(c.label)}</h3><span>${c.rows.length} ${c.rows.length === 1 ? "Eintrag" : "Einträge"} · ${pct(c.total, kindTotal)}</span></div>
      <div class="cat-a"><small>CHF</small><b class="serif num">${chf(c.total)}</b></div>
    </div>
    <div class="share"><b style="width:${kindTotal > 0 ? Math.max(1.5, (c.total / kindTotal) * 100) : 0}%"></b></div>
    ${
      c.rows.length
        ? `<table><tbody>${rows}</tbody></table>`
        : `<p class="empty">Keine Einträge in diesem Jahr.</p>`
    }
  </section>`;
}

/** Ergebnis je Turnier oder Turnierreise */
function tournaments(cats: ExportCategory[], year: number): string {
  const { blocks, open, general } = buildTournaments(cats);
  if (blocks.length === 0) return "";
  const sum = (f: (b: (typeof blocks)[number]) => number) => round(blocks.reduce((s, b) => s + f(b), 0));
  const openSum = round(open.reduce((s, l) => s + l.row.amount, 0));
  const hasInc = cats.some((c) => c.kind === "einnahmen");
  const cells = (inc: number, exp: number) => `${hasInc ? `<td class="a num">${chf(inc)}</td>` : ""}<td class="a num">${chf(exp)}</td>${hasInc ? `<td class="a num">${chf(inc - exp)}</td>` : ""}`;
  return `<section class="page trn">
    <div class="kind-head"><h2 class="serif">Turniere ${year}</h2><span>CHF</span></div>
    <table><thead><tr><th>Turnier / Reise</th>${hasInc ? `<th class="a">Einnahmen</th>` : ""}<th class="a">Ausgaben</th>${hasInc ? `<th class="a">Ergebnis</th>` : ""}</tr></thead><tbody>
    ${blocks.map((b) => `<tr><td class="l"><b>${esc(b.name)}</b>${b.events.length ? `<small>${esc(b.events.join(", "))}</small>` : ""}</td>${cells(b.income, b.expense)}</tr>`).join("")}
    <tr class="sub"><td>Total Turniere</td>${cells(sum((b) => b.income), sum((b) => b.expense))}</tr>
    </tbody></table>
    <p class="trn-note">Dazu Ausgaben ohne Turnier (Training, Ausbildung, Allgemeines): CHF ${chf(general)}.${openSum ? ` Turnier noch offen: CHF ${chf(openSum)}.` : ""}</p>
  </section>`;
}

function details(scope: ExportScope, cats: ExportCategory[], sum: ScopeSummary, year: number, index: number): string {
  const kinds = KINDS.map((kind) => {
    const list = cats.filter((c) => c.kind === kind);
    if (!list.length) return "";
    const total = round(list.reduce((s, c) => s + c.total, 0));
    return `<div class="kind">
      <div class="kind-head"><h2 class="serif">${KIND_LABEL[kind]}</h2><span class="num">CHF ${chf(total)}</span></div>
      ${list.map((c) => categoryBlock(c, total)).join("")}
    </div>`;
  }).join("");
  const hasInc = cats.some((c) => c.kind === "einnahmen");
  const hasExp = cats.some((c) => c.kind === "ausgaben");
  const bandKpis =
    hasInc && hasExp
      ? `<div><span>Einnahmen</span><b class="num">${chf0(sum.einnahmen)}</b></div>
        <div><span>Ausgaben</span><b class="num">${chf0(sum.ausgaben)}</b></div>
        <div><span>Ergebnis</span><b class="num ${sum.result < 0 ? "neg" : "pos"}">${signed(sum.result)}</b></div>`
      : `<div><span>${hasInc ? "Einnahmen" : "Ausgaben"}</span><b class="num">${chf0(hasInc ? sum.einnahmen : sum.ausgaben)}</b></div>`;
  return `<section class="page det">
    <div class="band">
      <div class="band-idx serif">${String(index).padStart(2, "0")}</div>
      <div class="band-t"><div class="eyebrow">Finanzen ${year} · Details</div><div class="serif band-h">${SCOPE_LABEL[scope]}</div></div>
      <div class="band-k">${bandKpis}</div>
    </div>
    ${kinds}
  </section>`;
}

function bodyHtml(year: number, categories: ExportCategory[], a: Assets): string {
  const sums = summarize(categories);
  const scopes = SCOPES.filter((s) => categories.some((c) => c.scope === s));
  const pages = scopes
    .map((scope, i) => {
      const cats = categories.filter((c) => c.scope === scope);
      const sum = sums.find((s) => s.scope === scope)!;
      return overview(scope, cats, sum, year, i + 1) + (scope === "golf" ? tournaments(cats, year) : "") + details(scope, cats, sum, year, i + 1);
    })
    .join("");
  return `<!DOCTYPE html><html lang="de-CH"><head><meta charset="utf-8"><style>
  ${fontFaces(a)}
  @page { size: A4; margin: 16mm 16mm 18mm; }
  ${BASE_CSS}
  .page + .page { break-before: page; }

  /* Übersicht */
  .ov-head { display: flex; justify-content: space-between; align-items: flex-end; padding-bottom: 5mm; border-bottom: 2px solid var(--ink); }
  .ov-head h1 { font-size: 44pt; line-height: .9; margin: 2.5mm 0 0; font-weight: 700; letter-spacing: -.02em; }
  .ov-head h1 span { color: var(--red); }
  .ov-head p { margin: 0 0 1.5mm; font-size: 9pt; letter-spacing: .14em; text-transform: uppercase; color: var(--muted); }
  .tiles { display: grid; grid-template-columns: 1fr 1fr 1.15fr; gap: 4mm; margin: 6mm 0; }
  .tile { padding: 4.5mm 5mm 4mm; background: var(--warm); border-top: 3px solid var(--ink); }
  .tile span { display: block; font-size: 7pt; font-weight: 700; letter-spacing: .2em; text-transform: uppercase; color: var(--muted); }
  .tile b { display: block; font-size: 25pt; font-weight: 700; line-height: 1.1; margin: 2mm 0 1mm; }
  .tile em { font-style: normal; font-size: 8pt; color: var(--muted); }
  .t-inc { border-top-color: var(--red); }
  .t-res { background: var(--ink); color: #fff; border-top-color: var(--red); }
  .t-res span, .t-res em { color: rgba(255,255,255,.6); }
  .t-res.neg b { color: #ff5a5f; }
  .panel { border: 1px solid var(--line); padding: 4.5mm 5mm; margin-bottom: 4mm; break-inside: avoid; }
  .panel-head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 3mm; }
  .panel-head h2 { font-size: 13pt; margin: 0; }
  .legend { display: flex; gap: 4mm; font-size: 7.5pt; color: var(--muted); }
  .legend i, .donut-legend i, .rk-l i { display: inline-block; width: 7px; height: 7px; border-radius: 2px; margin-right: 1.6mm; vertical-align: 0; }
  .split { display: grid; grid-template-columns: repeat(auto-fit, minmax(60mm, 1fr)); gap: 4mm; }
  .split:has(> .panel + .panel) { grid-template-columns: .82fr 1.18fr; }
  .split .panel { margin: 0; }
  .rk { margin: 0 0 2.8mm; }
  .rk-top { display: flex; justify-content: space-between; font-size: 8.5pt; margin-bottom: 1.2mm; }
  .rk-a em { font-style: normal; color: var(--muted); margin-left: 2mm; display: inline-block; min-width: 9mm; text-align: right; }
  .rk-bar { height: 5px; background: #f0ede7; border-radius: 3px; overflow: hidden; }
  .rk-bar b { display: block; height: 100%; border-radius: 3px; }
  .donut-wrap { display: flex; align-items: center; gap: 5mm; }
  .donut-legend { flex: 1; min-width: 0; font-size: 7.5pt; }
  .donut-legend div { display: flex; align-items: center; padding: .9mm 0; border-bottom: 1px solid var(--line); }
  .donut-legend span { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .donut-legend b { margin-left: 2mm; }

  /* Details */
  .band { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 6mm; background: var(--ink); color: #fff; padding: 6mm 6mm; margin-bottom: 7mm; }
  .band-idx { font-size: 38pt; font-weight: 700; color: var(--red); line-height: .9; }
  .band-h { font-size: 26pt; font-weight: 700; line-height: 1; margin-top: 1.5mm; }
  .band .eyebrow { color: rgba(255,255,255,.65); }
  .band-k { display: grid; grid-template-columns: repeat(3, auto); gap: 6mm; text-align: right; }
  .band-k span { display: block; font-size: 6.5pt; letter-spacing: .18em; text-transform: uppercase; color: rgba(255,255,255,.55); }
  .band-k b { font-size: 12pt; }
  .band-k b.neg { color: #ff5a5f; }
  .kind { margin-bottom: 4mm; }
  .kind + .kind { margin-top: 9mm; }
  .kind-head { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid var(--red); padding-bottom: 2mm; margin-bottom: 4mm; break-after: avoid; }
  .kind-head h2 { font-size: 20pt; margin: 0; }
  .kind-head span { font-weight: 700; font-size: 11pt; }
  .cat { margin: 0 0 6mm; }
  .cat-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 4mm; border-left: 4px solid var(--c); padding: .5mm 0 .5mm 3.5mm; break-after: avoid; }
  .cat-t h3 { font-size: 13pt; margin: 0; line-height: 1.15; }
  .cat-t span { font-size: 7.5pt; letter-spacing: .12em; text-transform: uppercase; color: var(--muted); }
  .cat-a { text-align: right; white-space: nowrap; }
  .cat-a small { font-size: 7pt; letter-spacing: .14em; color: var(--muted); margin-right: 1.5mm; }
  .cat-a b { font-size: 15pt; font-weight: 700; }
  .share { height: 3px; background: #f0ede7; margin: 2.4mm 0 1.5mm; break-after: avoid; }
  .share b { display: block; height: 100%; background: var(--c); }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 1.6mm 0; border-bottom: 1px solid var(--line); vertical-align: top; }
  tr { break-inside: avoid; }
  .d { width: 23mm; color: var(--muted); font-size: 8.5pt; }
  .l { padding-right: 4mm; }
  .a { width: 28mm; text-align: right; white-space: nowrap; }
  .sub td { font-weight: 700; background: var(--warm); padding-left: 2mm; border-bottom-color: var(--ink); break-after: avoid; }
  .sub td.a { padding-left: 0; padding-right: 0; }
  .trn th { font-size: 7pt; letter-spacing: .14em; text-transform: uppercase; color: var(--muted); text-align: left; padding: 0 0 2mm; border-bottom: 1px solid var(--ink); }
  .trn th.a { text-align: right; }
  .trn small { display: block; font-size: 7.5pt; color: var(--muted); }
  .trn-note { color: var(--muted); font-size: 8.5pt; margin: 4mm 0 0; }
  .empty { color: var(--muted); margin: 2mm 0 0; }
  </style></head><body>${pages}</body></html>`;
}

/* --------------------------------- Drucken ---------------------------------- */

async function printPdf(html: string): Promise<Uint8Array> {
  // Lokal (Windows) kann der mitgelieferte Chromium nicht laufen: INVOICE_CHROME_PATH setzen.
  const localChrome = process.env.INVOICE_CHROME_PATH?.trim();
  const browser = await puppeteer.launch({
    args: localChrome ? [] : chromium.args,
    executablePath: localChrome || (await chromium.executablePath()),
    headless: true,
  });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    return await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true });
  } finally {
    await browser.close();
  }
}

export async function buildExportPdf(year: number, categories: ExportCategory[]): Promise<Buffer> {
  const assets: Assets = {
    photo: await dataUri("brand-assets/images/export-cover.jpg", "image/jpeg"),
    logoNeg: await dataUri("brand-assets/logos/mauro-gilardi-logo-negativ.svg", "image/svg+xml"),
    playfairRegular: await dataUri("brand-assets/fonts/PlayfairDisplay-Regular.ttf", "font/ttf"),
    playfairBold: await dataUri("brand-assets/fonts/PlayfairDisplay-Bold.ttf", "font/ttf"),
  };
  const scopes = SCOPES.filter((s) => categories.some((c) => c.scope === s));
  const kinds = KINDS.filter((k) => categories.some((c) => c.kind === k));
  const subtitle = `${scopes.map((s) => SCOPE_LABEL[s]).join(" und ")} · ${kinds.map((k) => KIND_LABEL[k]).join(" und ")}`;

  const [coverBytes, bodyBytes] = await Promise.all([
    printPdf(coverHtml(year, categories, subtitle, assets)),
    printPdf(bodyHtml(year, categories, assets)),
  ]);

  const out = await PDFDocument.create();
  out.setTitle(`Finanzen ${year} – Mauro Gilardi Golf`);
  out.setAuthor("Mauro Gilardi Golf");
  const cover = await PDFDocument.load(coverBytes);
  const body = await PDFDocument.load(bodyBytes);
  for (const p of await out.copyPages(cover, [0])) out.addPage(p);
  for (const p of await out.copyPages(body, body.getPageIndices())) out.addPage(p);

  // Fusszeile auf allen Inhaltsseiten (nicht auf dem Deckblatt)
  const font = await out.embedFont(StandardFonts.Helvetica);
  const bold = await out.embedFont(StandardFonts.HelveticaBold);
  const pages = out.getPages();
  const muted = rgb(0.48, 0.47, 0.44);
  const mm = 72 / 25.4;
  pages.forEach((page, i) => {
    if (i === 0) return;
    const { width } = page.getSize();
    const yPos = 9 * mm;
    page.drawRectangle({ x: 16 * mm, y: yPos - 0.2 * mm, width: 1.6 * mm, height: 1.6 * mm, color: rgb(0.843, 0.098, 0.125) });
    page.drawText(`MAURO GILARDI GOLF  ·  FINANZEN ${year}`, { x: 19 * mm, y: yPos, size: 6.5, font: bold, color: muted });
    const label = `${i + 1} / ${pages.length}`;
    page.drawText(label, { x: width - 16 * mm - font.widthOfTextAtSize(label, 7.5), y: yPos, size: 7.5, font, color: muted });
  });

  return Buffer.from(await out.save());
}
