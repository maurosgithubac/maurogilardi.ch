import Link from "next/link";
import { PuttClient, type PuttTier } from "@/components/home/putt/putt-client";
import { seasonCampaign, seasonCosts } from "@/content/campaign";
import { goennerMembershipTiers } from "@/content/goennerMemberships";
import { getCommittedAnnualChf } from "@/lib/public-stats";

const IDS = ["hundert", "birdie", "eagle", "albatros"];

const chf = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "’");

/** Werde Teil vom Team: was die Saison kostet, wie weit sie finanziert ist und wie man mitmacht. */
export async function PuttSection() {
  const { year, goalChf } = seasonCampaign;
  const committed = seasonCampaign.showFunding ? await getCommittedAnnualChf() : null;
  const tiers: PuttTier[] = goennerMembershipTiers
    .filter((t) => IDS.includes(t.id))
    .map((t) => ({ id: t.id, name: t.title, price: t.priceChf }));
  const funded = committed == null ? null : Math.min(goalChf, committed);

  return (
    <section id="unterstuetzen" className="hn-putt" data-theme="dark" aria-labelledby="support-title">
      <header className="hn-team">
        <p className="hn-team__kicker">Werde Teil vom Team</p>
        <h2 id="support-title" className="hn-h2 hn-team__title">
          Meine Saison {year} kostet {chf(goalChf)} Franken.
        </h2>
        <p className="hn-team__lead">
          Getragen wird sie von Gönnern, Sponsoren und Partnern. Preisgeld ist Bonus. Jeder Beitrag bringt mich ein Turnier weiter.
        </p>
        <ul className="hn-team__costs">
          {seasonCosts.map((c) => (
            <li key={c.title}>
              <h3>{c.title}</h3>
              <p>{c.text}</p>
            </li>
          ))}
        </ul>
        {funded != null ? (
          <div className="hn-team__progress">
            <p>
              <span>
                <strong>{chf(funded)} CHF</strong> finanziert
              </span>
              <span>{chf(goalChf - funded)} CHF offen</span>
            </p>
            <div className="hn-team__bar" role="progressbar" aria-valuemin={0} aria-valuemax={goalChf} aria-valuenow={funded} aria-label="Finanzierung der Saison">
              <span style={{ transform: `scaleX(${(funded / goalChf).toFixed(4)})` }} />
            </div>
          </div>
        ) : null}
        <Link href="/2027" className="hn-team__more">
          Mehr zur Saison {year}
        </Link>
      </header>
      <PuttClient year={year} goal={goalChf} committed={committed} tiers={tiers} />
    </section>
  );
}
