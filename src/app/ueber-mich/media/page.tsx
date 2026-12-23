import { MediaPressExplorer } from "@/components/media-press-explorer";
import { AboutSubpageShell } from "@/components/about-subpage-shell";
import { Reveal } from "@/components/motion/reveal";
import { PressCrawl } from "@/components/scene/press-crawl";
import { SeoPageJsonLd } from "@/components/seo-page-json-ld";
import { enrichAndSortPressItems, pressOutlets, type PressOutlet } from "@/content/media-press";
import { siteContent } from "@/content/siteContent";
import { uebermichMediaMetadata } from "@/lib/seo/page-metadata";
import { seoImageAlts, seoImages } from "@/lib/seo/constants";
import { mediaPageGraph } from "@/lib/seo/webpage-jsonld";
import "@/styles/pages/media.css";

const MEDIA_DESCRIPTION =
  "Berichte, Interviews und Artikel über Mauro Gilardi — Swiss Golf, Golf.ch, Pro Golf Tour, Regionalmedien und mehr.";

export const metadata = uebermichMediaMetadata;

export default function UeberMichMediaPage() {
  const items = enrichAndSortPressItems();

  // Alle Quellen als Filter: gepflegte Reihenfolge, fehlende ("Weitere" bleibt am Schluss) ergänzt
  const known = new Set(pressOutlets.map((o) => o.id));
  const extra: PressOutlet[] = [];
  for (const item of items) {
    if (!known.has(item.outletId)) {
      known.add(item.outletId);
      extra.push({ id: item.outletId, label: item.outletLabel, description: "" });
    }
  }
  const weitereIndex = pressOutlets.findIndex((o) => o.id === "weitere");
  const outlets =
    weitereIndex === -1
      ? [...pressOutlets, ...extra]
      : [...pressOutlets.slice(0, weitereIndex), ...extra, ...pressOutlets.slice(weitereIndex)];

  const email = siteContent.contact.email;

  return (
    <>
      <SeoPageJsonLd
        schema={mediaPageGraph(items, MEDIA_DESCRIPTION)}
      />
      <AboutSubpageShell
        label="Über mich"
        title="Medien."
        lead="Was andere über mich schreiben, sortiert nach Jahr und Quelle."
        heroSrc={seoImages.readingGreen}
        heroAlt={seoImageAlts.readingGreen}
        heroFocus="50% 40%"
      >
        <PressCrawl title="Schlagzeilen." titleId="press-crawl-title" count={12} />

        <section className="mg-section mg-section--tight mg-press" aria-labelledby="press-title">
          <div className="mg-container">
            <header className="mg-section-head mg-section-head--split mg-press__head">
              <Reveal className="mg-press__head-main">
                <h2 id="press-title" className="mg-h2">
                  Was andere schreiben.
                </h2>
              </Reveal>
              <Reveal className="mg-press__head-aside" delay={0.1}>
                <p className="mg-body">
                  Vom Amateurlager 2020 bis zum Aufstieg in die HotelPlanner Tour. Jeder Eintrag führt direkt zur Quelle.
                </p>
              </Reveal>
            </header>

            <MediaPressExplorer items={items} outlets={outlets} />
          </div>
        </section>

        <section className="mg-section mg-section--tight mg-press-contact" aria-labelledby="press-contact-title">
          <div className="mg-container">
            <Reveal className="mg-press-contact__panel">
              <div className="mg-press-contact__copy">
                <h2 id="press-contact-title" className="mg-h3 mg-press-contact__title">
                  Anfragen von Medien
                </h2>
                <p className="mg-body">
                  Für Interviews, Bildmaterial oder einen fehlenden Bericht in dieser Liste: am einfachsten per
                  E-Mail.
                </p>
              </div>
              <div className="mg-press-contact__actions">
                <a href={`mailto:${email}`} className="mg-btn mg-btn--primary mg-press-contact__mail">
                  <span className="mg-press-contact__mail-text">{email}</span>
                </a>
              </div>
            </Reveal>
          </div>
        </section>
      </AboutSubpageShell>
    </>
  );
}
