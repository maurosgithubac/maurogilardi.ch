import Image from "next/image";
import Link from "next/link";
import { DotTitle } from "@/components/scene/dot-title";
import { Scene } from "@/components/scene/scene";
import { careerStats } from "@/content/career";

type Panel = { year: string; rank: string; title: string; image: string; alt: string; pos?: string };

/** Schlussränge der Pro Golf Tour, siehe content/career.ts */
const PANELS: Panel[] = [
  {
    year: "2024",
    rank: "50.",
    title: "Erste volle Saison",
    image: "/brand-assets/images/home/mauro-gilardi-eisenschlag-berge.jpg",
    alt: "Mauro Gilardi beim Eisenschlag vor Bergkulisse",
    pos: "32% 50%",
  },
  {
    year: "2025",
    rank: "13.",
    title: "Erster Toursieg",
    image: "/brand-assets/images/home/mauro-gilardi-toursieg-2025.jpg",
    alt: "Mauro Gilardi mit der Siegertrophäe 2025",
    pos: "46% 30%",
  },
  {
    year: String(careerStats.pgtRankingYear),
    rank: `${careerStats.pgtRankingCurrent}.`,
    title: "Aufstieg",
    image: "/brand-assets/images/home/mauro-gilardi-toursieg-2026.jpg",
    alt: "Mauro Gilardi mit dem Pokal nach dem Playoff-Sieg in den Niederlanden",
    pos: "56% 40%",
  },
];

/** So lange steht jede Würfelseite still (siehe steps() in effects.ts) */
const STOPS = ["-0.04,0.105", "0.395,0.605", "0.895,1"];

/** Drei Saisons auf einem Würfel: Jede Drehung ist ein besserer Schlussrang. */
export function RankStack() {
  return (
    <Scene effect="cube" axis="x" className="sc-cube sc-cube--full" theme="dark" length={2} lengthPhone={1.7} labelledBy="hn-rank-title">
      <h2 id="hn-rank-title" className="mg-sr-only">
        Meine Schlussränge auf der Pro Golf Tour
      </h2>
      <ol className="sc-cube__faces">
        {PANELS.map((p, i) => (
          <li key={p.year} className="sc-cube__face" data-part="face">
            <Image src={p.image} alt={p.alt} fill quality={85} sizes="100vw" className="hn-cover" style={{ objectPosition: p.pos }} />
            <div className="hn-rank__shade" aria-hidden="true" />
            <div className="hn-rank__content">
              <p className="hn-rank__num">
                <span className="mg-sr-only">Rang </span>
                <DotTitle text={p.rank} at={STOPS[i]} />
              </p>
              <h3 className="hn-rank__title">
                Pro Golf Tour {p.year}
                <span>{p.title}</span>
              </h3>
            </div>
          </li>
        ))}
      </ol>
      <div className="sc-action sc-action--top">
        <Link href="/erfolge" className="mg-btn mg-btn--light mg-btn--lg">
          Alle Erfolge
        </Link>
      </div>
    </Scene>
  );
}
