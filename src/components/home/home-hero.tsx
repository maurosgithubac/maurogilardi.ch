import Image from "next/image";
import Link from "next/link";
import { TourFlight, type FlightStop } from "@/components/home/flight/tour-flight";
import { SeasonBackdrop, SeasonFront, SeasonGreeting, SeasonOnTitle } from "@/components/season/season";
import { seasonCampaign } from "@/content/campaign";
import { HOME_BASE } from "@/content/pgtVenueCoordinates";
import { fallbackRows, type KalenderEventRow } from "@/lib/kalender-events";
import { todayIso } from "@/lib/season-status";
import { createSupabaseServerClient } from "@/lib/supabase-server";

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

export async function HomeHero() {
  const rows = await loadRows();
  const today = todayIso(new Date());
  // Nur ein Turnier (keine Camps): das laufende, sonst das nächste. Der ganze Kalender steht auf /kalender.
  const next = rows.find((r) => r.kind !== "camp" && (r.end_date || r.start_date) >= today && r.lat != null && r.lon != null);
  const running = next != null && next.start_date <= today;
  const stops: FlightStop[] = next
    ? [
        {
          id: next.id,
          name: next.name,
          dates: dates(next.start_date, next.end_date || next.start_date),
          place: [next.location, next.country].filter(Boolean).join(", "),
          lat: next.lat as number,
          lon: next.lon as number,
        },
      ]
    : [];

  return (
    <TourFlight
      home={HOME_BASE}
      stops={stops}
      tourTitle={!next ? "Der nächste Kalender folgt." : running ? "Läuft gerade." : "Als Nächstes."}
      photo={
        <>
          <Image
            src="/brand-assets/images/home/mauro-gilardi-abschlag-driver.jpg"
            alt="Mauro Gilardi im Durchschwung nach einem Abschlag mit dem Driver"
            width={1920}
            height={1920}
            priority
            quality={85}
            sizes="(max-width: 900px) 135vw, 78vw"
            className="hn-hero__img"
          />
          <SeasonBackdrop />
        </>
      }
      intro={
        <>
          <SeasonFront />
          <div className="hn-hero">
            <SeasonGreeting />
            <h1 className="hn-hero__title">
              <span className="season-host">
                Mauro
                <SeasonOnTitle />
              </span>{" "}
              <span>Gilardi</span>
            </h1>
            <div className="hn-hero__side">
              <p className="hn-hero__lead">Golfprofi. {seasonCampaign.year} auf der HotelPlanner Tour.</p>
              <Link href="/sponsoring" className="mg-btn mg-btn--accent mg-btn--lg" data-track="hero_cta">
                Gönner werden
              </Link>
            </div>
          </div>
        </>
      }
    />
  );
}
