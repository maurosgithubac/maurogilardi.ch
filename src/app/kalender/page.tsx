import { KalenderView } from "@/components/kalender/kalender-view";
import { PageHero } from "@/components/page-hero";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { HOTELPLANNER_2027_SEASON_LABEL } from "@/content/hotelplanner2027";
import { HOME_BASE } from "@/content/pgtVenueCoordinates";
import { buildSeason, fallbackRows, selectKalenderRows, type KalenderEventRow } from "@/lib/kalender-events";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { HOME_COUNTRY_CODE } from "@/lib/country-flags";
import { flagDataUrls } from "@/lib/country-flags-server";
import { seoImageAlts, seoImages } from "@/lib/seo/constants";
import { buildPageMetadata } from "@/lib/seo/page-metadata";
import "@/styles/pages/kalender.css";

/** Eigenes canonical und Sprachangabe, damit die Seite in der Sitemap und bei Google sauber zugeordnet ist. */
export const metadata = buildPageMetadata({
  path: "/kalender",
  title: "Kalender · HotelPlanner Tour 2027",
  description: `Alle Turniere der HotelPlanner Tour 2027 auf einem Globus und im Kalender. Die Reise startet in ${HOME_BASE.name}.`,
  image: "progolfTour",
});

/** Wird nach jeder Änderung im Admin sofort neu erzeugt (revalidatePath). Zusätzlich alle 5 Minuten. */
export const revalidate = 300;

/** Termine aus der Datenbank. Ist die Tabelle nicht erreichbar, bleibt die Seite mit dem bisherigen Stand sichtbar. */
async function loadRows(): Promise<KalenderEventRow[]> {
  try {
    const { rows } = await selectKalenderRows(createSupabaseServerClient());
    return rows ?? fallbackRows();
  } catch {
    return fallbackRows();
  }
}

export default async function KalenderPage() {
  const rows = await loadRows();
  const { events, totals } = buildSeason(rows);
  const flags = flagDataUrls([HOME_COUNTRY_CODE, ...events.map((e) => e.countryCode)]);

  return (
    <div className="mg-page site-page kalender-page">
      <SiteHeader variant="overlay" />

      <main id="inhalt">
        <PageHero
          eyebrow={`${HOTELPLANNER_2027_SEASON_LABEL} · Kalender`}
          title="Eine Saison. Eine Linie um die Welt."
          lead={`In Blöcken von rund vier Turnierwochen unterwegs, dazwischen kurz zu Hause in ${HOME_BASE.name}.`}
          image={seoImages.progolfTour}
          imageAlt={seoImageAlts.progolfTour}
        />

        <KalenderView events={events} totals={totals} homeName={HOME_BASE.name} seasonLabel={HOTELPLANNER_2027_SEASON_LABEL} flags={flags} />
      </main>
      <SiteFooter />
    </div>
  );
}
