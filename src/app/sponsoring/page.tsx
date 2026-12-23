import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { GoennerInquiryForm } from "@/components/goenner/inquiry-form";
import { ThanksWall } from "@/components/goenner/thanks-wall";
import { TierGrid } from "@/components/goenner/tier-grid";
import { PageHero } from "@/components/page-hero";
import { SeoPageJsonLd } from "@/components/seo-page-json-ld";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { TwintPaylinkButton } from "@/components/twint-paylink-button";
import { CountUp } from "@/components/motion/count-up";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { SplitText } from "@/components/motion/split-text";
import { careerStats } from "@/content/career";
import { goennerturnierPhotographers, goennerturnierPhotos } from "@/content/goennerturnier-photos";
import { GoennerturnierGallery } from "@/components/goenner/goennerturnier-gallery";
import { seoImageAlts, seoImages } from "@/lib/seo/constants";
import { sponsoringMetadataSeo, sponsoringSchema } from "@/lib/seo/page-metadata";

export const metadata: Metadata = sponsoringMetadataSeo;

/** Gönner-Zahl aus dem Admin-Portal stündlich aktualisieren */
export const revalidate = 3600;

const PROMISES = [
  { title: "Direkt", text: "Du schreibst mir persönlich. Keine Agentur, keine Umwege." },
  { title: "Persönlich", text: "Details, Termine und Wünsche klären wir im Gespräch." },
  { title: "Ehrlich", text: "Jeden Monat Updates von der Tour, auch wenn es mal nicht läuft." },
];

export default function SponsoringPage() {
  return (
    <div className="mg-page site-page goenner-page">
      <SeoPageJsonLd schema={sponsoringSchema} />
      <SiteHeader variant="overlay" />

      <main id="inhalt">
        <PageHero
          title="Gönner werden."
          lead={
            <>
              Ab 100 Franken im Jahr bist du Teil meines Teams. Mit Birdie, Eagle oder Albatros kommen Gönnerturnier,
              Golfklinik und eine Runde mit mir dazu.
            </>
          }
          image={seoImages.golfEvent}
          imageAlt={seoImageAlts.golfEvent}
          actions={
            <>
              <a href="#modelle" className="mg-btn mg-btn--primary">
                Modelle ansehen
              </a>
              <Link href="/partner" className="mg-btn mg-btn--glass">
                Für Unternehmen
              </Link>
            </>
          }
        />

        <section className="mg-section mg-section--tight" aria-labelledby="why-title">
          <div className="mg-container mg-why">
            <div className="mg-why__intro">
              <Reveal delay={0.05}>
                <h2 id="why-title" className="mg-h3">
                  Eine Saison kostet mich rund{" "}
                  <span className="mg-accent">
                    <CountUp to={careerStats.seasonBudgetChf} /> CHF
                  </span>
                  . Getragen wird sie von Menschen wie dir.
                </h2>
              </Reveal>
            </div>
            <Stagger as="ol" className="mg-promises">
              {PROMISES.map((p) => (
                <StaggerItem as="li" key={p.title} className="mg-promise">
                  <h3 className="mg-value__title">{p.title}</h3>
                  <p className="mg-body">{p.text}</p>
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        </section>

        <section id="modelle" className="mg-section mg-support" aria-labelledby="modelle-title">
          <div className="mg-container">
            <header className="mg-section-head mg-section-head--split">
              <div>
                <SplitText as="h2" id="modelle-title" className="mg-h2" text="Das passende Modell." />
              </div>
              <Reveal delay={0.1}>
                <p className="mg-lead">
                  Alle Beiträge gelten pro Jahr. Der 100er Club läuft direkt über TWINT, die anderen Modelle fragst du
                  unten an, ich melde mich persönlich.
                </p>
              </Reveal>
            </header>

            <TierGrid headingLevel="h3" inquiryHref="/sponsoring?modell={id}#anfrage" />

            <Reveal className="mg-support__twint">
              <div>
                <p className="mg-support__twint-title">Mit freiem Betrag unterstützen</p>
                <p className="mg-body">Einmalig und unkompliziert per TWINT. Jeder Franken fliesst in die Saison.</p>
              </div>
              <TwintPaylinkButton variant="hero" />
            </Reveal>
          </div>
        </section>

        <section id="goennerturnier" className="mg-section" aria-labelledby="turnier-title">
          <div className="mg-container">
            <header className="mg-section-head mg-section-head--split">
              <div>
                <SplitText as="h2" id="turnier-title" className="mg-h2" text="Ein Tag mit dem ganzen Team." />
              </div>
              <Reveal delay={0.1}>
                <p className="mg-lead">
                  Einmal im Jahr spielen wir zusammen. Birdie-, Eagle- und Albatros-Member sind dabei. So sah es in den
                  letzten Jahren aus.
                </p>
              </Reveal>
            </header>
            <Reveal>
              <GoennerturnierGallery photos={goennerturnierPhotos} photographers={goennerturnierPhotographers} />
            </Reveal>
          </div>
        </section>

        <section id="anfrage" className="mg-section mg-inquiry-section" aria-labelledby="anfrage-title">
          <div className="mg-container mg-inquiry-layout">
            <div className="mg-inquiry-layout__intro">
              <Reveal delay={0.05}>
                <h2 id="anfrage-title" className="mg-h2">
                  Jetzt anmelden.
                </h2>
              </Reveal>
              <Reveal delay={0.1}>
                <ol className="mg-steps">
                  <li>
                    <span>
                      <strong>Anmelden</strong>, dauert eine Minute.
                    </span>
                  </li>
                  <li>
                    <span>
                      <strong>Rechnung oder TWINT</strong>, wie es dir passt.
                    </span>
                  </li>
                  <li>
                    <span>
                      <strong>Willkommen im Team</strong>: Newsletter, WhatsApp-Chat, Gönnerturnier.
                    </span>
                  </li>
                </ol>
              </Reveal>
            </div>
            <Reveal className="mg-card mg-inquiry-card" delay={0.1}>
              <Suspense fallback={<div className="mg-inquiry-placeholder" aria-hidden="true" />}>
                <GoennerInquiryForm />
              </Suspense>
            </Reveal>
          </div>
        </section>

        <ThanksWall />
      </main>

      <SiteFooter />
    </div>
  );
}
