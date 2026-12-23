import Image from "next/image";
import Link from "next/link";
import { homeMarqueeSponsorCards } from "@/content/sponsorsSite";

/** Firmen: Angebot, Foto von der Golfklinik und die bestehenden Partner. */
export function PartnerSection() {
  const sponsors = homeMarqueeSponsorCards();
  return (
    <section className="hn-partner" data-theme="dark" aria-labelledby="partner-teaser-title">
      <div className="hn-partner__photo">
        <Image
          src="/brand-assets/images/home/mauro-gilardi-golfklinik.jpg"
          alt="Mauro Gilardi schlägt an einer Golfklinik vor Gästen ab"
          fill
          sizes="100vw"
          className="hn-cover"
        />
      </div>
      <div className="hn-partner__copy">
        <h2 id="partner-teaser-title" className="hn-h2">
          Deine Firma auf der Tour, Dein Team auf dem Platz.
        </h2>
        <div className="hn-prose">
          <p>
            Golfkliniken, Golfrunden und Anlässe für Dein Team, dazu Sichtbarkeit auf meiner Website und in meiner
            Kommunikation. Das Paket stimmen wir persönlich auf Deine Ziele ab, ab 2’000 Franken im Jahr.
          </p>
        </div>
        <Link href="/partner" className="mg-btn mg-btn--light mg-btn--lg">
          Partner werden
        </Link>
      </div>
      {sponsors.length > 0 ? (
        <div className="hn-partner__logos">
          <h3>Diese Partner sind schon dabei</h3>
          <ul>
            {sponsors.map((s) => {
              const logo = <Image src={s.logo_url} alt={s.name} width={168} height={64} sizes="168px" />;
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
        </div>
      ) : null}
    </section>
  );
}
