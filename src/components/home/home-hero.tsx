import Image from "next/image";
import Link from "next/link";
import { TourFlight, type FlightStop } from "@/components/home/flight/tour-flight";
import { MAX_STOPS } from "@/components/ball/ball-renderer";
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
  const upcoming = rows.filter((r) => (r.end_date || r.start_date) >= today && r.lat != null && r.lon != null).slice(0, MAX_STOPS - 1);
  const stops: FlightStop[] = upcoming.map((r) => ({
    id: r.id,
    name: r.name,
    dates: dates(r.start_date, r.end_date || r.start_date),
    place: [r.location, r.country].filter(Boolean).join(", "),
    lat: r.lat as number,
    lon: r.lon as number,
  }));

  const year = upcoming[0]?.start_date.slice(0, 4) ?? String(seasonCampaign.year);

  return (
    <TourFlight
      home={HOME_BASE}
      stops={stops}
      tourTitle={stops.length > 0 ? `Tour ${year}` : "Der nächste Kalender folgt."}
      photo={
        <>
          <Image
            src="/brand-assets/images/home/mauro-gilardi-abschlag-driver.jpg"
            alt="Mauro Gilardi im Durchschwung nach einem Abschlag mit dem Driver"
            width={1920}
            height={1920}
            priority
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
