import Image from "next/image";
import { AboutSubpageShell } from "@/components/about-subpage-shell";
import { Reveal } from "@/components/motion/reveal";
import { ClubRing } from "@/components/scene/club-ring";
import { SeoPageJsonLd } from "@/components/seo-page-json-ld";
import { equipmentTheGolfersMalans } from "@/content/equipment";
import { uebermichEquipmentMetadata } from "@/lib/seo/page-metadata";
import { seoImageAlts, seoImages } from "@/lib/seo/constants";
import { ueberMichChildGraph } from "@/lib/seo/webpage-jsonld";
import "@/styles/pages/equipment.css";

const PAGE_PATH = "/ueber-mich/equipment";

const EQUIPMENT_DESCRIPTION = "Mein Bag: Schläger von Driver bis Putter — und wo ich mich beraten lasse.";

export const metadata = uebermichEquipmentMetadata;

export default function UeberMichEquipmentPage() {
  return (
    <>
      <SeoPageJsonLd
        schema={ueberMichChildGraph({
          path: PAGE_PATH,
          leafName: "Mein Bag",
          name: "Mein Bag – Equipment",
          description: EQUIPMENT_DESCRIPTION,
        })}
      />
      <AboutSubpageShell
        label="Über mich"
        title="Mein Bag."
        lead="Womit ich spiele und wer mich fittet."
        heroSrc={seoImages.puttingAction}
        heroAlt={seoImageAlts.puttingAction}
        heroFocus="60% 50%"
        heroBgClassName="about-hero-bg--focus-top"
      >
        <ClubRing title="Von Driver bis Putter." titleId="mg-bag-title" detail />

        <section className="mg-section mg-fitter" aria-labelledby="mg-fitter-title">
          <div className="mg-container mg-fitter__layout">
            <Reveal className="mg-fitter__media">
              <div className="mg-fitter__frame">
                <Image
                  src={equipmentTheGolfersMalans.imageSrc}
                  alt={equipmentTheGolfersMalans.imageAlt}
                  fill
                  className="mg-fitter__img"
                  sizes="(max-width: 959px) calc(100vw - 2rem), 600px"
                />
              </div>
            </Reveal>
            <Reveal className="mg-fitter__copy" delay={0.1}>
              <h2 id="mg-fitter-title" className="mg-h2 mg-fitter__title">
                {equipmentTheGolfersMalans.kicker}
              </h2>
              <div className="mg-fitter__text">
                {equipmentTheGolfersMalans.paragraphs.map((p, i) => (
                  <p key={`equipment-fitter-${i}`} className="mg-body">
                    {p}
                  </p>
                ))}
              </div>
              <a
                href={equipmentTheGolfersMalans.websiteHref}
                className="mg-btn mg-btn--ghost mg-fitter__cta"
                target="_blank"
                rel="noopener noreferrer"
              >
                {equipmentTheGolfersMalans.websiteLabel}
                <span className="mg-sr-only"> (öffnet in neuem Tab)</span>
              </a>
            </Reveal>
          </div>
        </section>
      </AboutSubpageShell>
    </>
  );
}
