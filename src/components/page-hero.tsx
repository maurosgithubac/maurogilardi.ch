import Image from "next/image";
import type { ReactNode } from "react";
import { ParallaxMedia, ScrollFadeOut } from "@/components/motion/parallax-media";
import { Reveal } from "@/components/motion/reveal";
import { TitleBall } from "@/components/scene/title-ball";

type Props = {
  title: string;
  lead?: ReactNode;
  image: string;
  imageAlt: string;
  actions?: ReactNode;
  /** CSS object-position fürs Bild, z. B. "50% 20%" */
  focus?: string;
};

/** Einheitlicher Seiten-Hero: Vollbild-Foto, das beim Scrollen nach hinten kippt, und ein Golfball als Punkt im Titel. */
export function PageHero({ title, lead, image, imageAlt, actions, focus }: Props) {
  const dot = title.endsWith(".");
  const cut = title.lastIndexOf(" ") + 1;
  return (
    <section className="mg-page-hero mg-grain" data-theme="dark">
      <ParallaxMedia className="mg-hero__media">
        <Image
          src={image}
          alt={imageAlt}
          fill
          priority
          sizes="100vw"
          className="mg-hero__img"
          style={focus ? { objectPosition: focus } : undefined}
        />
      </ParallaxMedia>
      <div className="mg-hero__scrim" aria-hidden="true" />
      <ScrollFadeOut className="mg-page-hero__content mg-container">
        <h1 className="mg-page-hero__title">
          {dot ? (
            <>
              {title.slice(0, cut)}
              {/* Letztes Wort und Punkt bleiben zusammen */}
              <span className="mg-dot-word">
                {title.slice(cut, -1)}
                <span className="mg-dot">.</span>
              </span>
            </>
          ) : (
            title
          )}
        </h1>
        {lead ? (
          <Reveal y={16} delay={0.35}>
            <p className="mg-lead mg-hero__lead">{lead}</p>
          </Reveal>
        ) : null}
        {actions ? (
          <Reveal y={16} delay={0.45} className="mg-hero__actions">
            {actions}
          </Reveal>
        ) : null}
      </ScrollFadeOut>
      {dot ? <TitleBall /> : null}
    </section>
  );
}
