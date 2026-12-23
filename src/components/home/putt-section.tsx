import { PuttClient, type PuttTier } from "@/components/home/putt/putt-client";
import { seasonCampaign } from "@/content/campaign";
import { goennerMembershipTiers } from "@/content/goennerMemberships";
import { getCommittedAnnualChf } from "@/lib/public-stats";

const IDS = ["hundert", "birdie", "eagle", "albatros"];

export async function PuttSection() {
  const committed = seasonCampaign.showFunding ? await getCommittedAnnualChf() : null;
  const tiers: PuttTier[] = goennerMembershipTiers
    .filter((t) => IDS.includes(t.id))
    .map((t) => ({ id: t.id, name: t.title, price: t.priceChf, benefits: t.benefits.map((b) => b.text) }));

  return (
    <section id="unterstuetzen" className="hn-putt" data-theme="dark" aria-labelledby="support-title">
      <PuttClient year={seasonCampaign.year} goal={seasonCampaign.goalChf} committed={committed} tiers={tiers} />
    </section>
  );
}
