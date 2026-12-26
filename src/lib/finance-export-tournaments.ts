/**
 * Turnier-Auswertung für den Jahresexport.
 *
 * Ausgaben gehören zu einem Turnier oder einer Turnierreise, wenn sie das Etikett «Turnier: Name» tragen
 * (auf der Ausgabenseite setzbar). «Kein Turnier» heisst: geprüft, gehört zu keinem Turnier.
 * Preisgelder und ProAms kommen über das Datum dazu: zur letzten Reise, die vorher begonnen hat.
 */
import type { ExportCategory, ExportRow } from "@/lib/finance-export";

export const TOURNAMENT_TAG_PREFIX = "Turnier: ";
export const NO_TOURNAMENT_TAG = "Kein Turnier";
/** So lange nach Reisebeginn zählt ein Preisgeld noch zur Reise (längste Reise 2026: 19 Tage). */
const MAX_TRIP_DAYS = 20;

/** Bei diesen Kategorien ist ohne Etikett unklar, ob ein Turnier dahintersteht. */
const NEEDS_TOURNAMENT = new Set(["Startgelder", "Turnierpakete", "Flüge", "Unterkunft"]);

export function tournamentFromTags(tags: string[]): string | null {
  const tag = tags.find((t) => t.startsWith(TOURNAMENT_TAG_PREFIX));
  return tag ? tag.slice(TOURNAMENT_TAG_PREFIX.length).trim() || null : null;
}

export function tournamentIsOpen(category: string, tags: string[]): boolean {
  return NEEDS_TOURNAMENT.has(category) && !tournamentFromTags(tags) && !tags.includes(NO_TOURNAMENT_TAG);
}

export type TripStart = { name: string; start: string };

/** Reisebeginn je Turnier: erste Pauschale (Kilometer, Verpflegung). Startgeld und Flug werden oft viel früher bezahlt. */
export function tripStarts(rows: { booked_on: string; source: string; tags: string[] }[]): TripStart[] {
  const map = new Map<string, string>();
  for (const r of rows) {
    const name = tournamentFromTags(r.tags);
    if (!name || r.source !== "Pauschale") continue;
    const old = map.get(name);
    if (!old || r.booked_on < old) map.set(name, r.booked_on);
  }
  return [...map].map(([name, start]) => ({ name, start })).sort((a, b) => a.start.localeCompare(b.start));
}

export function tournamentForDate(date: string, trips: TripStart[]): string | null {
  const trip = trips.filter((t) => t.start <= date).at(-1);
  if (!trip) return null;
  const days = (Date.parse(date) - Date.parse(trip.start)) / 86_400_000;
  return days <= MAX_TRIP_DAYS ? trip.name : null;
}

export type TournamentLine = { category: ExportCategory; row: ExportRow };
export type TournamentBlock = {
  name: string;
  /** Erstes Datum der Reise, für die Reihenfolge */
  start: string;
  /** Namen der gespielten Turniere laut Preisgeld-Liste */
  events: string[];
  income: number;
  expense: number;
  result: number;
  /** Ausgaben je Kategorie */
  byCategory: Map<string, number>;
  lines: TournamentLine[];
};

const r2 = (n: number) => Math.round(n * 100) / 100;

export function buildTournaments(categories: ExportCategory[]): {
  blocks: TournamentBlock[];
  /** Ausgaben, bei denen das Turnier noch fehlt */
  open: TournamentLine[];
  /** Golf-Ausgaben ohne Turnier: Training, Ausbildung, allgemeine Kosten */
  general: number;
} {
  const map = new Map<string, TournamentBlock>();
  const open: TournamentLine[] = [];
  let general = 0;
  for (const category of categories) {
    if (category.scope !== "golf") continue;
    for (const row of category.rows) {
      if (!row.tournament) {
        if (category.kind === "ausgaben") {
          if (row.tournamentOpen) open.push({ category, row });
          else general += row.amount;
        }
        continue;
      }
      let b = map.get(row.tournament);
      if (!b) {
        b = { name: row.tournament, start: "", events: [], income: 0, expense: 0, result: 0, byCategory: new Map(), lines: [] };
        map.set(row.tournament, b);
      }
      b.lines.push({ category, row });
      if (category.kind === "einnahmen") {
        b.income += row.amount;
        if (!b.events.includes(row.label)) b.events.push(row.label);
      } else {
        b.expense += row.amount;
        b.byCategory.set(category.label, r2((b.byCategory.get(category.label) ?? 0) + row.amount));
      }
    }
  }
  const blocks = [...map.values()].map((b) => {
    b.lines.sort((x, y) => x.row.date.localeCompare(y.row.date));
    const trip = b.lines.find((l) => l.row.flatRate) ?? b.lines[0];
    return { ...b, start: trip.row.date, income: r2(b.income), expense: r2(b.expense), result: r2(b.income - b.expense) };
  });
  blocks.sort((a, b) => a.start.localeCompare(b.start));
  open.sort((a, b) => a.row.date.localeCompare(b.row.date));
  return { blocks, open, general: r2(general) };
}
