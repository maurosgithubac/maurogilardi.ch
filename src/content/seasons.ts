/**
 * Anlässe im Jahr, zu denen die Startseite ein kleines Element zeigt.
 * Die Daten rechnen sich selbst aus, auch Ostern, Fasnacht und Advent. Hier ist nichts nachzuführen.
 * Vorschau für jeden Anlass: /?anlass=ostern (Name = id).
 */

export type SeasonId =
  | "neujahr"
  | "dreikoenig"
  | "valentin"
  | "fasnacht"
  | "chalandamarz"
  | "ostern"
  | "fruehling"
  | "muttertag"
  | "vatertag"
  | "sommer"
  | "bundesfeier"
  | "herbst"
  | "halloween"
  | "raebeliechtli"
  | "samichlaus"
  | "advent"
  | "weihnachten";

export type Season = { id: SeasonId; greeting: string; /** Brennende Kerzen im Advent */ candles: number };

const DAY = 86_400_000;
const utc = (year: number, month: number, day: number) => Date.UTC(year, month - 1, day);

/** Ostersonntag, gregorianischer Kalender (Meeus/Jones/Butcher) */
export function easterSunday(year: number): number {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return utc(year, Math.floor(n / 31), (n % 31) + 1);
}

/** Der vierte Sonntag vor Weihnachten: immer zwischen 27. November und 3. Dezember */
export function firstAdvent(year: number): number {
  const latest = utc(year, 12, 3);
  return latest - new Date(latest).getUTCDay() * DAY;
}

/** Der n-te Sonntag eines Monats */
export function nthSunday(year: number, month: number, n: number): number {
  const first = utc(year, month, 1);
  return first + (((7 - new Date(first).getUTCDay()) % 7) + (n - 1) * 7) * DAY;
}

type Range = { id: SeasonId; from: number; to: number; greeting: string };

/** Bei Überschneidungen gewinnt der erste Eintrag. */
function rangesOf(year: number): Range[] {
  const easter = easterSunday(year);
  return [
    { id: "neujahr", from: utc(year, 1, 1), to: utc(year, 1, 2), greeting: `Auf ein gutes ${year}.` },
    { id: "dreikoenig", from: utc(year, 1, 6), to: utc(year, 1, 6), greeting: "Heute ist Dreikönigstag." },
    { id: "valentin", from: utc(year, 2, 14), to: utc(year, 2, 14), greeting: "Schönen Valentinstag." },
    { id: "chalandamarz", from: utc(year, 3, 1), to: utc(year, 3, 1), greeting: "Heute ist Chalandamarz." },
    // Schmutziger Donnerstag bis Fasnachtsdienstag
    { id: "fasnacht", from: easter - 52 * DAY, to: easter - 47 * DAY, greeting: "Schöne Fasnacht." },
    // Karsamstag bis Ostermontag
    { id: "ostern", from: easter - DAY, to: easter + DAY, greeting: "Frohe Ostern." },
    { id: "fruehling", from: utc(year, 3, 20), to: utc(year, 3, 22), greeting: "Der Frühling ist da." },
    // Zweiter Sonntag im Mai, erster Sonntag im Juni
    { id: "muttertag", from: nthSunday(year, 5, 2), to: nthSunday(year, 5, 2), greeting: "Schönen Muttertag." },
    { id: "vatertag", from: nthSunday(year, 6, 1), to: nthSunday(year, 6, 1), greeting: "Schönen Vatertag." },
    { id: "sommer", from: utc(year, 6, 21), to: utc(year, 6, 23), greeting: "Der Sommer ist da." },
    { id: "bundesfeier", from: utc(year, 7, 31), to: utc(year, 8, 1), greeting: "Schönen 1. August." },
    { id: "herbst", from: utc(year, 9, 22), to: utc(year, 9, 24), greeting: "Der Herbst ist da." },
    { id: "halloween", from: utc(year, 10, 31), to: utc(year, 10, 31), greeting: "Happy Halloween." },
    // Umzüge sind je nach Ort verschieden, gezeigt wird rund um den Martinstag
    { id: "raebeliechtli", from: utc(year, 11, 9), to: utc(year, 11, 11), greeting: "Zeit für Räbeliechtli." },
    { id: "samichlaus", from: utc(year, 12, 6), to: utc(year, 12, 6), greeting: "Heute kommt der Samichlaus." },
    { id: "advent", from: firstAdvent(year), to: utc(year, 12, 23), greeting: "Schöne Adventszeit." },
    { id: "weihnachten", from: utc(year, 12, 24), to: utc(year, 12, 26), greeting: "Frohe Weihnachten." },
    { id: "weihnachten", from: utc(year, 12, 27), to: utc(year, 12, 30), greeting: "Schöne Festtage." },
    { id: "neujahr", from: utc(year, 12, 31), to: utc(year, 12, 31), greeting: `Auf ein gutes ${year + 1}.` },
  ];
}

const toSeason = (r: Range, year: number, day: number): Season => ({
  id: r.id,
  greeting: r.greeting,
  candles: r.id === "advent" ? Math.min(4, Math.floor((day - firstAdvent(year)) / (7 * DAY)) + 1) : 0,
});

/** Anlass an einem Tag (YYYY-MM-DD) oder null */
export function seasonOn(iso: string): Season | null {
  const day = Date.parse(`${iso}T00:00:00Z`);
  const year = Number(iso.slice(0, 4));
  const hit = rangesOf(year).find((r) => r.from <= day && day <= r.to);
  return hit ? toSeason(hit, year, day) : null;
}

/** Für die Vorschau: der nächste Zeitraum eines Anlasses, gezeigt an seinem letzten Tag */
export function seasonById(id: string, iso: string): Season | null {
  const day = Date.parse(`${iso}T00:00:00Z`);
  const year = Number(iso.slice(0, 4));
  for (const y of [year, year + 1]) {
    const hit = rangesOf(y).find((r) => r.id === id && r.to >= day);
    if (hit) return toSeason(hit, y, hit.to);
  }
  return null;
}
