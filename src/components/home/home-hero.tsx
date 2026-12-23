import Image from "next/image";
import Link from "next/link";
import { TourFlight, type FlightStop } from "@/components/home/flight/tour-flight";
import { seasonCampaign } from "@/content/campaign";
import { distanceKm, HOME_BASE } from "@/content/pgtVenueCoordinates";
import { fallbackRows, type KalenderEventRow } from "@/lib/kalender-events";
import { getCommittedAnnualChf } from "@/lib/public-stats";
import { todayIso } from "@/lib/season-status";
import { createSupabaseServerClient } from "@/lib/supabase-server";

const MAX_STOPS = 6;

/** Gleiche Quelle wie /kalender: Tabelle im Admin, sonst die festen Startwerte. */
async function loadRows(): Promise<KalenderEventRow[]> {
  try {
    const { data, error } = await createSupabaseServerClient()
      .from("kalender_events")
      .select("id,name,start_date,end_date,location,country,lat,lon,kind,info_url")
      .order("start_date", { ascending: true });
    return error || !data ? fallbackRows() : (data as KalenderEventRow[]);
  } catch {
    return fallbackRows();
  }
}

/** «21. bis 24. Januar» */
function dates(start: string, end: string): string {
  const f = (iso: string, month: boolean) =>
    new Intl.DateTimeFormat("de-CH", { day: "numeric", ...(month ? { month: "long" } : {}), timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
  if (start === end) return f(start, true);
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  return `${sameMonth ? `${Number(start.slice(8))}.` : f(start, true)} bis ${f(end, true)}`;
}

const thousands = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "’");

export async function HomeHero() {
  const [rows, committed] = await Promise.all([loadRows(), getCommittedAnnualChf()]);
  const today = todayIso(new Date());
  const upcoming = rows.filter((r) => (r.end_date || r.start_date) >= today && r.lat != null && r.lon != null).slice(0, MAX_STOPS);
  const stops: FlightStop[] = upcoming.map((r) => ({
    id: r.id,
    name: r.name,
    dates: dates(r.start_date, r.end_date || r.start_date),
    place: [r.location, r.country].filter(Boolean).join(", "),
    lat: r.lat as number,
    lon: r.lon as number,
  }));

  let km = 0;
  let prev: { lat: number; lon: number } = HOME_BASE;
  for (const s of stops) {
    km += distanceKm(prev, s);
    prev = s;
  }
  const tournaments = upcoming.filter((r) => r.kind !== "camp").length;
  const year = upcoming[0]?.start_date.slice(0, 4) ?? String(seasonCampaign.year);
  const pct = committed == null || !seasonCampaign.showFunding ? null : Math.min(100, Math.round((committed / seasonCampaign.goalChf) * 100));

  return (
    <TourFlight
      home={HOME_BASE}
      stops={stops}
      tourTitle={stops.length > 0 ? `So geht es ${year} weiter.` : "Der nächste Kalender folgt."}
      tourText={
        stops.length > 0
          ? `${tournaments} ${tournaments === 1 ? "Turnier" : "Turniere"}, ${thousands(Math.round(km / 100) * 100)} Kilometer ab ${HOME_BASE.name}.`
          : "Sobald die Tour die Termine veröffentlicht, stehen sie hier."
      }
      photo={
        <Image
          src="/brand-assets/images/home/mauro-gilardi-abschlag-driver.jpg"
          alt="Mauro Gilardi im Durchschwung nach einem Abschlag mit dem Driver"
          width={1920}
          height={1920}
          priority
          sizes="(max-width: 900px) 135vw, 78vw"
          className="hn-hero__img"
        />
      }
      intro={
        <div className="hn-hero">
          <h1 className="hn-hero__title">
            <span>Mauro</span> <span>Gilardi</span>
          </h1>
          <div className="hn-hero__side">
            <p className="hn-hero__lead">
              Schweizer Golfprofi. 2027 spiele ich auf der HotelPlanner Tour, eine Stufe unter der DP World Tour.
            </p>
            <Link href="/sponsoring" className="mg-btn mg-btn--accent mg-btn--lg" data-track="hero_cta">
              Gönner werden
            </Link>
            {pct == null ? null : (
              <a href="#unterstuetzen" className="hn-hero__fund" data-track="funding_hero_click">
                  <span className="hn-hero__track" aria-hidden="true">
                    <i style={{ left: `${pct}%` }} />
                    <b style={{ width: `${pct}%` }} />
                  </span>
                  {pct} % der Saison {seasonCampaign.year} sind finanziert
                </a>
              )}
          </div>
        </div>
      }
    />
  );
}
