import Image from "next/image";
import Link from "next/link";
import { DotTitle } from "@/components/scene/dot-title";
import { Scene } from "@/components/scene/scene";
import { homeMarqueeSponsorCards } from "@/content/sponsorsSite";

const PHOTO = "/brand-assets/images/home/mauro-gilardi-golfklinik.jpg";

function Leaf({ first }: { first?: boolean }) {
  return (
    <div className="sc-doors__leaf" data-part="leaf" aria-hidden={first ? undefined : true}>
      <div className="sc-doors__photo">
        <Image src={PHOTO} alt={first ? "Mauro Gilardi schlägt an einer Golfklinik vor Gästen ab" : ""} fill sizes="100vw" />
        <p className="sc-title" aria-hidden="true">
          <DotTitle text="Deine Firma auf der Tour." at="-0.03,0.14" />
        </p>
      </div>
    </div>
  );
}

/** Partner in Kurzform: Das Foto geht auf wie ein Tor, dahinter stehen die bestehenden Partner. */
export function PartnerSection() {
  const sponsors = homeMarqueeSponsorCards();
  return (
    <Scene effect="doors" className="sc-doors" length={1.3} lengthPhone={1.1} labelledBy="partner-teaser-title">
      <h2 id="partner-teaser-title" className="mg-sr-only">
        Deine Firma auf der Tour.
      </h2>
      <div className="sc-doors__behind" data-part="behind">
        <ul>
          {sponsors.map((s) => {
            const logo = <Image src={s.logo_url} alt={s.name} width={168} height={64} sizes="240px" />;
            return (
              <li key={s.id}>
                {!s.website_url ? (
                  logo
                ) : s.website_url.startsWith("/") ? (
                  <Link href={s.website_url}>{logo}</Link>
                ) : (
                  <a href={s.website_url} target="_blank" rel="noopener noreferrer">
                    {logo}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
        <div className="sc-doors__actions">
          <Link href="/partner" className="mg-btn mg-btn--dark mg-btn--lg">
            Partner werden
          </Link>
          <Link href="/ueber-mich/sponsoren" className="mg-btn mg-btn--ghost mg-btn--lg">
            Alle Sponsoren
          </Link>
        </div>
      </div>
      {/* Der Ball fliegt durchs offene Tor nach hinten */}
      <span className="mg-ball-far" data-ball-stop="far" data-ball-at="0.62,1" aria-hidden="true" />
      <Leaf first />
      <Leaf />
    </Scene>
  );
}
