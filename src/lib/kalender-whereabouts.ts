/**
 * Wo ist Mauro heute? Reine Funktion aus Kalender und Datum, ohne Zugriff auf die Uhr.
 *
 * Annahmen zu den Reisetagen:
 * - Abreise 3 Tage vor dem ersten Termin eines Blocks (Proberunden, Pro-Am).
 * - Heimreise am Tag nach dem letzten Termin eines Blocks.
 * Ein Block endet bei einem Termin mit «danach nach Hause» oder am Saisonende.
 */

import { daysBetween } from "@/lib/season-status";

export type WhereEvent = {
  id: string;
  name: string;
  start: string;
  end: string;
  dates: string;
  place: string;
  country: string;
  countryCode: string | null;
  lat: number | null;
  lon: number | null;
  kind: "turnier" | "camp";
  homeAfterKm: number | null;
};

export type WhereState = "home" | "event" | "arrival" | "between" | "return";

export type Whereabouts = {
  state: WhereState;
  /** Zuhause oder unterwegs, für die grosse Marke. */
  away: boolean;
  label: string;
  title: string;
  detail: string;
  countryCode: string | null;
  /** Ort für die «Jetzt»-Markierung auf dem Globus (null = Zuhause). */
  eventId: string | null;
};

export const DEPART_DAYS_BEFORE = 3;
export const RETURN_DAYS_AFTER = 1;

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function inDays(n: number): string {
  if (n <= 0) return "heute";
  if (n === 1) return "morgen";
  return `in ${n} Tagen`;
}

/** Termine in Reiseblöcke teilen: ein Block endet nach «danach nach Hause». */
export function travelBlocks<T extends WhereEvent>(events: T[]): T[][] {
  const sorted = [...events].sort((a, b) => a.start.localeCompare(b.start));
  const blocks: T[][] = [];
  let cur: T[] = [];
  for (const ev of sorted) {
    cur.push(ev);
    if (ev.homeAfterKm != null) {
      blocks.push(cur);
      cur = [];
    }
  }
  if (cur.length) blocks.push(cur);
  return blocks;
}

export function whereabouts(events: WhereEvent[], today: string, homeName: string, homeCode: string): Whereabouts {
  const home = (title: string, detail: string): Whereabouts => ({
    state: "home",
    away: false,
    label: "Zuhause",
    title,
    detail,
    countryCode: homeCode,
    eventId: null,
  });

  for (const block of travelBlocks(events)) {
    const first = block[0];
    const last = block[block.length - 1];
    const leave = addDays(first.start, -DEPART_DAYS_BEFORE);
    const back = addDays(last.end, RETURN_DAYS_AFTER);
    if (today < leave || today > back) continue;

    const live = block.find((ev) => ev.start <= today && today <= ev.end);
    if (live) {
      const day = daysBetween(live.start, today) + 1;
      const total = daysBetween(live.start, live.end) + 1;
      return {
        state: "event",
        away: true,
        label: live.kind === "camp" ? "Away · Trainingscamp" : "Away · Turnier läuft",
        title: live.name,
        detail: `${live.place}${live.country ? `, ${live.country}` : ""}${total > 1 ? ` · Tag ${day} von ${total}` : ""}`,
        countryCode: live.countryCode,
        eventId: live.id,
      };
    }

    const next = block.find((ev) => ev.start > today);
    if (next && next === first) {
      return {
        state: "arrival",
        away: true,
        label: "Away · Anreise",
        title: `Unterwegs nach ${next.place}`,
        detail: `${next.name} beginnt ${inDays(daysBetween(today, next.start))}`,
        countryCode: next.countryCode,
        eventId: next.id,
      };
    }
    if (next) {
      return {
        state: "between",
        away: true,
        label: "Away · Zwischen zwei Turnieren",
        title: `Weiter nach ${next.place}`,
        detail: `${next.name} beginnt ${inDays(daysBetween(today, next.start))}`,
        countryCode: next.countryCode,
        eventId: next.id,
      };
    }
    return {
      state: "return",
      away: true,
      label: "Heimreise",
      title: `Zurück nach ${homeName}`,
      detail: `Nach ${last.name}`,
      countryCode: homeCode,
      eventId: null,
    };
  }

  // Zuhause: nächste Abreise oder Saisonpause
  const nextBlock = travelBlocks(events).find((b) => addDays(b[0].start, -DEPART_DAYS_BEFORE) > today);
  if (nextBlock) {
    const leave = addDays(nextBlock[0].start, -DEPART_DAYS_BEFORE);
    const byCountry = new Map<string, string>();
    for (const e of nextBlock) {
      const key = e.countryCode ?? (e.country || e.place);
      if (!byCountry.has(key)) byCountry.set(key, e.country || e.place);
    }
    const places = [...byCountry.values()].join(", ");
    return home(
      `Zuhause in ${homeName}`,
      `Abreise ${inDays(daysBetween(today, leave))}: ${nextBlock.length} ${nextBlock.length === 1 ? "Termin" : "Termine"} in ${places}`,
    );
  }
  return home(`Zuhause in ${homeName}`, events.length ? "Die Saison ist abgeschlossen." : "Die Termine folgen.");
}
