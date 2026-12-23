import Image from "next/image";
import Link from "next/link";
import { careerStats } from "@/content/career";

type Panel = { year: string; rank: string; title: string; text: string; href?: string; more?: string; image: string; alt: string; pos?: string };

/** Schlussränge der Pro Golf Tour, siehe content/career.ts */
const PANELS: Panel[] = [
  {
    year: "2024",
    rank: "50.",
    title: "Erste volle Saison",
    text: "Vier Cuts bei acht Starts auf der Challenge Tour. Im August kündige ich meinen Job.",
    image: "/brand-assets/images/home/mauro-gilardi-eisenschlag-berge.jpg",
    alt: "Mauro Gilardi beim Eisenschlag vor Bergkulisse",
    pos: "32% 50%",
  },
  {
    year: "2025",
    rank: "13.",
    title: "Erster Toursieg",
    text: "Meine erste Saison als Vollzeitprofi: ein Sieg auf der Pro Golf Tour, sieben Top-15-Resultate und der Titel am Swiss Golf Open.",
    image: "/brand-assets/images/home/mauro-gilardi-toursieg-2025.jpg",
    alt: "Mauro Gilardi mit der Siegertrophäe 2025",
    pos: "46% 30%",
  },
  {
    year: String(careerStats.pgtRankingYear),
    rank: `${careerStats.pgtRankingCurrent}.`,
    title: "Aufstieg",
    text: "Playoff-Sieg in den Niederlanden und der Sprung auf die HotelPlanner Tour. Ab 2027 trennt mich noch eine Stufe von der DP World Tour.",
    href: "/blog/aufstieg-hotelplanner-tour",
    more: "Wie der Aufstieg gelang",
    image: "/brand-assets/images/home/mauro-gilardi-toursieg-2026.jpg",
    alt: "Mauro Gilardi mit dem Pokal nach dem Playoff-Sieg in den Niederlanden",
    pos: "56% 40%",
  },
];

/** Drei Saisons als Vollbild-Stapel: Jede neue schiebt sich über die letzte. */
export function RankStack() {
  return (
    <section className="hn-rank" data-theme="dark" aria-labelledby="hn-rank-title">
      <h2 id="hn-rank-title" className="mg-sr-only">
        Meine Schlussränge auf der Pro Golf Tour
      </h2>
      <ol className="hn-rank__list">
        {PANELS.map((p) => (
          <li key={p.year} className="hn-rank__panel">
            <div className="hn-rank__inner">
              <Image src={p.image} alt={p.alt} fill sizes="100vw" className="hn-cover hn-rank__img" style={{ objectPosition: p.pos }} />
              <div className="hn-rank__shade" aria-hidden="true" />
              <div className="hn-rank__content">
                <p className="hn-rank__num">
                  <span className="mg-sr-only">Rang </span>
                  {p.rank}
                </p>
                <div className="hn-rank__copy">
                  <p className="hn-rank__year">Pro Golf Tour {p.year}</p>
                  <h3 className="hn-rank__title">{p.title}</h3>
                  <p>{p.text}</p>
                  {p.href ? (
                    <Link href={p.href} className="mg-btn mg-btn--light">
                      {p.more}
                    </Link>
                  ) : null}
                </div>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <div className="hn-rank__end">
        <Link href="/erfolge" className="mg-link-arrow">
          Alle Stationen seit 2005
        </Link>
      </div>
    </section>
  );
}
