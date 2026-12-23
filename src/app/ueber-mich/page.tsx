import Image from "next/image";
import Link from "next/link";
import { siteContent } from "@/content/siteContent";
import { AboutSubnav } from "@/components/about-subnav";
import { PageHero } from "@/components/page-hero";
import { FillText } from "@/components/scene/fill-text";
import { SeoPageJsonLd } from "@/components/seo-page-json-ld";
import { Scene } from "@/components/scene/scene";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { CountUp } from "@/components/motion/count-up";
import { uebermichMetadata, uebermichSchema } from "@/lib/seo/page-metadata";
import { seoImageAlts, seoImages } from "@/lib/seo/constants";

export const metadata = uebermichMetadata;

const aboutFacts = [
  { label: "Jahrgang", value: "1999" },
  { label: "Heimat", value: "Graubünden" },
  { label: "Club", value: "Golfclub Domat/Ems" },
  { label: "Profi seit", value: "2022" },
  { label: "Tour 2027", value: "HotelPlanner Tour" },
];

export default function UeberMichPage() {
  const [lead, ...rest] = siteContent.story;
  // Werdegang in ganzen Sätzen, Fakten wie in content/career.ts
  const story = [
    "Mit Golf angefangen habe ich 2005, lange neben Unihockey und Eishockey. 2012 fiel in Holland die Entscheidung: Golf ist mein Sport. 2017 gewann ich die Engadin International Amateur Championship, 2020 holten wir mit dem Schweizer Team Bronze an der Team-Europameisterschaft.",
    "2022 wechselte ich zu den Profis, zuerst mit einer Teilzeitstelle in der Informatik nebenher. Im August 2024 habe ich gekündigt und ganz auf Golf gesetzt. 2025 kam der erste Sieg auf der Pro Golf Tour, 2026 der zweite und mit Rang 4 der Aufstieg in die HotelPlanner Tour.",
    ...rest,
  ];
  const { projectsShowcase } = siteContent;

  return (
    <div className="mg-page site-page about-page">
      <SeoPageJsonLd schema={uebermichSchema} />
      <SiteHeader variant="overlay" />

      <main id="inhalt">
        <PageHero
          title="Mauro Gilardi."
          lead={
            <>
              Schweizer Golfprofi aus Graubünden. Ich führe meine Karriere wie ein Unternehmen, mit einem Ziel: der DP World
              Tour.
            </>
          }
          image={seoImages.portraitTournament}
          imageAlt={seoImageAlts.portraitTournament}
          actions={
            <>
              <Link href="/erfolge" className="mg-btn mg-btn--light">
                Meine Erfolge
              </Link>
              <Link href="/blog" className="mg-btn mg-btn--glass">
                Zum Blog
              </Link>
            </>
          }
        />

        <AboutSubnav />

        <section className="mg-section" aria-labelledby="about-story-title">
          <div className="mg-container mg-about-story">
            <div className="mg-about-story__head">
              <Reveal delay={0.05}>
                <h2 id="about-story-title" className="mg-h2">
                  Mein Weg.
                </h2>
              </Reveal>
              <Reveal delay={0.1} className="mg-about-portrait">
                <figure className="mg-about-portrait__media">
                  <Image
                    src={seoImages.portraitStanding}
                    alt={seoImageAlts.portraitStanding}
                    fill
                    sizes="(max-width: 960px) 90vw, 30vw"
                    className="mg-cover"
                  />
                </figure>
                <dl className="mg-about-facts">
                  {aboutFacts.map((fact) => (
                    <div key={fact.label} className="mg-about-facts__row">
                      <dt>{fact.label}</dt>
                      <dd>{fact.value}</dd>
                    </div>
                  ))}
                </dl>
              </Reveal>
            </div>
            <div className="mg-about-story__body">
              <FillText className="mg-story__fill" text={lead} />
              {story.map((paragraph) => (
                <Reveal key={paragraph.slice(0, 32)}>
                  <p className="mg-body mg-about-story__para">{paragraph}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="mg-section mg-about-projects mg-grain" data-theme="dark" aria-labelledby="about-projects-title">
          <div className="mg-container">
            <header className="mg-section-head mg-section-head--split">
              <div>
                <Reveal delay={0.05}>
                  <h2 id="about-projects-title" className="mg-h2">
                    Sport, IT und Struktur.
                  </h2>
                </Reveal>
              </div>
              <Reveal delay={0.1}>
                <p className="mg-lead">{projectsShowcase.intro}</p>
              </Reveal>
            </header>

            <Stagger as="ul" className="mg-kpis" aria-label="Projektkennzahlen">
              {projectsShowcase.kpis.map((kpi) => (
                <StaggerItem as="li" key={kpi.label} className="mg-stat">
                  <span className="mg-stat__value">
                    <CountUp to={Number(kpi.value)} />
                  </span>
                  <span className="mg-stat__label">{kpi.label}</span>
                </StaggerItem>
              ))}
            </Stagger>

            <Reveal>
              <ul className="mg-roles">
                {projectsShowcase.responsibilities.map((role) => (
                  <li key={role}>{role}</li>
                ))}
              </ul>
            </Reveal>

            <Scene as="ul" effect="deal" className="mg-projects mg-swipe">
              {projectsShowcase.projects.map((project) => (
                <StaggerItem as="li" key={project.name}>
                  <div className="mg-project">
                    <a href={project.href} target="_blank" rel="noopener noreferrer" className="mg-project__link">
                      <span className="mg-project__type">{project.type}</span>
                      <h3 className="mg-project__name">
                        {project.name}
                      </h3>
                      <p className="mg-project__text">{project.text}</p>
                    </a>
                  </div>
                </StaggerItem>
              ))}
            </Scene>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
