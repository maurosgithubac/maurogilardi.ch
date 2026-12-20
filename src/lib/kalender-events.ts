import { formatPgtEventDateRange } from "@/content/pgtSeasonEvents";
import { HOME_BASE, distanceKm } from "@/content/pgtVenueCoordinates";
import { hotelplanner2027Events } from "@/content/hotelplanner2027";
import { pgtVenueCoordinates } from "@/content/pgtVenueCoordinates";
import { countryCode } from "@/lib/country-flags";
import type { KalenderEvent, KalenderTotals } from "@/components/kalender/kalender-view";

export type KalenderKind = "turnier" | "camp";

/** Zeile aus der Tabelle kalender_events. */
export type KalenderEventRow = {
  id: string;
  name: string;
  start_date: string; // YYYY-MM-DD
  end_date: string;
  location: string;
  country: string;
  lat: number | null;
  lon: number | null;
  kind: KalenderKind;
  info_url: string | null;
  /** Nach diesem Termin geht es kurz nach Hause (Ende eines Reiseblocks). Fehlt vor Migration 035. */
  home_after?: boolean;
};

export const KALENDER_TAG = "kalender";

/**
 * Ortssuche über OpenStreetMap (Nominatim). Gibt null zurück, wenn nichts gefunden wird.
 * Der Dienst verlangt einen aussagekräftigen User-Agent; hier nur der Projektname.
 */
export async function geocodeLocation(location: string, country: string): Promise<{ lat: number; lon: number } | null> {
  const query = [location, country].filter((x) => x && x.trim()).join(", ");
  if (!query) return null;
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "maurogilardi-kalender/1.0", "Accept-Language": "de" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { lat: string; lon: string }[];
    if (!data.length) return null;
    const lat = Number(data[0].lat);
    const lon = Number(data[0].lon);
    return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
  } catch {
    return null;
  }
}

const KALENDER_COLUMNS = "id,name,start_date,end_date,location,country,lat,lon,kind,info_url";

type KalenderQueryClient = {
  from: (table: "kalender_events") => {
    select: (columns: string) => {
      order: (column: string, opts: { ascending: boolean }) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
    };
  };
};

/**
 * Alle Termine laden. Fehlt die Spalte home_after noch (Migration 035 nicht ausgeführt),
 * wird ohne sie gelesen, damit Seite und Admin weiter funktionieren.
 */
export async function selectKalenderRows(
  supabase: KalenderQueryClient,
): Promise<{ rows: KalenderEventRow[] | null; error: string | null; homeAfterMissing: boolean }> {
  const withHome = await supabase.from("kalender_events").select(`${KALENDER_COLUMNS},home_after`).order("start_date", { ascending: true });
  if (!withHome.error) return { rows: (withHome.data ?? []) as KalenderEventRow[], error: null, homeAfterMissing: false };
  if (!/home_after/.test(withHome.error.message)) return { rows: null, error: withHome.error.message, homeAfterMissing: false };
  const plain = await supabase.from("kalender_events").select(KALENDER_COLUMNS).order("start_date", { ascending: true });
  if (plain.error) return { rows: null, error: plain.error.message, homeAfterMissing: true };
  return { rows: (plain.data ?? []) as KalenderEventRow[], error: null, homeAfterMissing: true };
}

/** Startwerte aus dem bisherigen Code, falls die Tabelle leer oder nicht erreichbar ist. */
export function fallbackRows(): KalenderEventRow[] {
  return hotelplanner2027Events.map((ev) => {
    const v = pgtVenueCoordinates[ev.id];
    return {
      id: ev.id,
      name: ev.name,
      start_date: ev.start,
      end_date: ev.end,
      location: v?.place ?? ev.where,
      country: v?.country ?? "",
      lat: v?.lat ?? null,
      lon: v?.lon ?? null,
      kind: ev.kind === "camp" ? "camp" : "turnier",
      info_url: ev.tourPageUrl ?? null,
      home_after: ev.homeAfter === true,
    };
  });
}

/**
 * Kette Wattwil → Turniere → Wattwil, samt Summen. Eingabe: Zeilen aus der Tabelle.
 * Ist bei einem Termin «danach nach Hause» gesetzt, führt die Strecke dort zurück nach Wattwil
 * und der nächste Block startet wieder zu Hause.
 */
export function buildSeason(rows: KalenderEventRow[]): { events: KalenderEvent[]; totals: KalenderTotals } {
  const sorted = [...rows].sort((a, b) => a.start_date.localeCompare(b.start_date));
  let prev: { lat: number; lon: number } = HOME_BASE;
  let prevLabel: string = HOME_BASE.name;
  let chainKm = 0;
  let homeTrips = 0;
  let longest: { km: number; name: string; from: string; to: string } | null = null;
  const countries = new Set<string>();
  const lastWithPoint = sorted.reduce((last, r, i) => (r.lat != null && r.lon != null ? i : last), -1);

  const events: KalenderEvent[] = sorted.map((r, i) => {
    const hasPoint = r.lat != null && r.lon != null;
    const fromPlace = prevLabel;
    const leg = hasPoint ? distanceKm(prev, { lat: r.lat as number, lon: r.lon as number }) : null;
    if (leg != null) {
      chainKm += leg;
      if (!longest || leg > longest.km) longest = { km: leg, name: r.name, from: prevLabel, to: r.location };
    }
    if (r.country) countries.add(r.country);
    if (hasPoint) {
      prev = { lat: r.lat as number, lon: r.lon as number };
      prevLabel = r.location;
    }

    // Heimreise zwischen zwei Blöcken (nach dem letzten Termin zählt sie als Rückreise)
    let homeKm: number | null = null;
    if (r.home_after && i < lastWithPoint && prev !== HOME_BASE) {
      homeKm = distanceKm(prev, HOME_BASE);
      chainKm += homeKm;
      homeTrips += 1;
      prev = HOME_BASE;
      prevLabel = HOME_BASE.name;
    }

    return {
      id: r.id,
      name: r.name,
      start: r.start_date,
      end: r.end_date,
      dates: formatPgtEventDateRange({ id: r.id, name: r.name, where: r.location, start: r.start_date, end: r.end_date }),
      place: r.location,
      country: r.country,
      countryCode: countryCode(r.country),
      lat: r.lat,
      lon: r.lon,
      legKm: leg,
      fromPlace,
      kind: r.kind,
      url: r.info_url ?? undefined,
      homeAfterKm: homeKm,
    };
  });

  const returnKm = prev === HOME_BASE ? 0 : distanceKm(prev, HOME_BASE);
  const totals: KalenderTotals = {
    tournaments: events.filter((e) => e.kind === "turnier").length,
    countries: countries.size,
    chainKm,
    returnKm,
    totalKm: chainKm + returnKm,
    homeTrips,
    longest,
  };
  return { events, totals };
}

/** Eingabe aus dem Admin-Formular prüfen und bereinigen. */
export function parseKalenderInput(body: Record<string, unknown>):
  | { ok: true; value: Omit<KalenderEventRow, "id"> & { needsGeocode: boolean } }
  | { ok: false; error: string } {
  const name = String(body.name ?? "").trim();
  const start = String(body.start_date ?? "").trim();
  const end = String(body.end_date ?? start).trim();
  const location = String(body.location ?? "").trim();
  const country = String(body.country ?? "").trim();
  const kind = body.kind === "camp" ? "camp" : "turnier";
  const info = String(body.info_url ?? "").trim() || null;
  const homeAfter = body.home_after === true || body.home_after === "true";
  const latRaw = body.lat;
  const lonRaw = body.lon;
  const lat = latRaw === "" || latRaw == null ? null : Number(latRaw);
  const lon = lonRaw === "" || lonRaw == null ? null : Number(lonRaw);

  if (name.length < 2 || name.length > 160) return { ok: false, error: "Name fehlt." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return { ok: false, error: "Startdatum fehlt." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) return { ok: false, error: "Enddatum fehlt." };
  if (end < start) return { ok: false, error: "Das Enddatum liegt vor dem Startdatum." };
  if (location.length < 2 || location.length > 200) return { ok: false, error: "Ort fehlt." };
  if (info && !/^https?:\/\//.test(info)) return { ok: false, error: "Der Link muss mit https:// beginnen." };
  if ((lat != null && !Number.isFinite(lat)) || (lon != null && !Number.isFinite(lon))) {
    return { ok: false, error: "Koordinaten sind ungültig." };
  }

  return {
    ok: true,
    value: {
      name,
      start_date: start,
      end_date: end,
      location,
      country,
      lat,
      lon,
      kind,
      info_url: info,
      home_after: homeAfter,
      needsGeocode: lat == null || lon == null,
    },
  };
}
