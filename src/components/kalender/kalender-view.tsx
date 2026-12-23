"use client";

import { useMemo, useSyncExternalStore } from "react";
import { KalenderJourney } from "@/components/kalender/kalender-journey";
import { KalenderNextBanner } from "@/components/kalender/kalender-next";
import { classifySeason, todayIso, type EventStatus } from "@/lib/season-status";

export type KalenderEvent = {
  id: string;
  name: string;
  start: string;
  end: string;
  dates: string;
  place: string;
  country: string;
  lat: number | null;
  lon: number | null;
  /** Luftlinie vom vorherigen Halt (Heimatort oder vorheriges Turnier). */
  legKm: number | null;
  fromPlace: string;
  kind: "turnier" | "camp";
  url?: string;
};

export type KalenderTotals = {
  tournaments: number;
  countries: number;
  chainKm: number;
  returnKm: number;
  totalKm: number;
  longest: { km: number; name: string; from: string; to: string } | null;
};

type Props = {
  events: KalenderEvent[];
  totals: KalenderTotals;
  homeName: string;
  seasonLabel: string;
};

const MONTHS = [
  "Januar",
  "Februar",
  "März",
  "April",
  "Mai",
  "Juni",
  "Juli",
  "August",
  "September",
  "Oktober",
  "November",
  "Dezember",
];

const STATUS_LABEL: Record<EventStatus, string> = {
  live: "Live",
  next: "Nächste Reise",
  upcoming: "Kommend",
  past: "Gespielt",
};

const CLOCK_TICK_MS = 15 * 60 * 1000;

function subscribeClock(onChange: () => void) {
  const id = window.setInterval(onChange, CLOCK_TICK_MS);
  return () => window.clearInterval(id);
}

const readToday = () => todayIso(new Date());
const serverToday = () => null;

const formatKm = (km: number) => `${String(Math.round(km)).replace(/\B(?=(\d{3})+(?!\d))/g, "’")} km`;

/** «21. bis 24.» oder «29. April bis 2. Mai» */
function shortDates(ev: KalenderEvent): string {
  const day = (iso: string) => `${Number(iso.slice(8))}.`;
  const month = (iso: string) => MONTHS[Number(iso.slice(5, 7)) - 1];
  if (ev.start === ev.end) return day(ev.start);
  return ev.start.slice(0, 7) === ev.end.slice(0, 7) ? `${day(ev.start)} bis ${day(ev.end)}` : `${day(ev.start)} bis ${day(ev.end)} ${month(ev.end)}`;
}

export function KalenderView({ events, totals, homeName }: Props) {
  // Erst im Browser bekannt (Datum des Besuchers), serverseitig null.
  const today = useSyncExternalStore(subscribeClock, readToday, serverToday);
  const status = useMemo(() => (today ? classifySeason(events, today) : null), [events, today]);

  const byMonth = MONTHS.map((name, i) => ({
    name,
    events: events.filter((ev) => Number(ev.start.slice(5, 7)) === i + 1),
  })).filter((m) => m.events.length > 0);

  return (
    <>
      <KalenderNextBanner events={events} today={today} />
      <KalenderJourney events={events} totals={totals} homeName={homeName} />

      <section className="kal-calendar" aria-label="Turnierkalender">
        <div className="mg-container">
          {events.length === 0 ? (
            <p className="mg-lead">Die Termine sind noch nicht veröffentlicht. Sobald sie feststehen, stehen sie hier.</p>
          ) : null}

          {byMonth.map((month) => (
            <section key={month.name} className="kal-month" aria-labelledby={`kal-m-${month.name}`}>
              <h2 id={`kal-m-${month.name}`} className="kal-month__name">
                {month.name}
              </h2>
              <ol className="kal-list">
                {month.events.map((ev) => {
                  const s = status?.byId[ev.id] ?? "upcoming";
                  return (
                    <li key={ev.id} className="kal-row" data-status={s}>
                      <p className="kal-row__dates">{shortDates(ev)}</p>
                      <div className="kal-row__main">
                        <h3>{ev.name}</h3>
                        <p>{[ev.place, ev.country].filter(Boolean).join(", ")}</p>
                        <p>
                          {[
                            s !== "upcoming" && status ? STATUS_LABEL[s] : "",
                            ev.kind === "camp" ? "Trainingscamp" : "",
                            ev.legKm !== null ? `${formatKm(ev.legKm)} ab ${ev.fromPlace}` : "",
                          ]
                            .filter(Boolean)
                            .join(", ")}
                        </p>
                      </div>
                      {ev.url ? (
                        <a href={ev.url} target="_blank" rel="noopener noreferrer" className="mg-link-arrow">
                          Turnierseite
                        </a>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      </section>
    </>
  );
}
