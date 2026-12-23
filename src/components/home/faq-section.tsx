"use client";

import Link from "next/link";
import { useState } from "react";
import { DotTitle } from "@/components/scene/dot-title";

export type FlipCard = { question: string; answer: string };

/** Fragen in Kurzform: Karte antippen, die Antwort steht auf der Rückseite. */
export function FaqSection({ cards }: { cards: FlipCard[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="hn-faq" aria-labelledby="faq-teaser-title">
      <h2 id="faq-teaser-title" className="sc-title">
        <DotTitle text="Gut zu wissen." />
      </h2>
      <ul className="hn-faq__cards mg-swipe">
        {cards.map((c, i) => {
          const on = open === i;
          return (
            <li key={c.question}>
              <button type="button" className="hn-flip" aria-expanded={on} onClick={() => setOpen(on ? null : i)}>
                <span className="hn-flip__side">
                  <span className="hn-flip__q">{c.question}</span>
                  <span className="hn-flip__hint">Umdrehen</span>
                </span>
                <span className="hn-flip__side hn-flip__side--back" aria-hidden={!on}>
                  <span>{c.answer}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <Link href="/ueber-mich/faq" className="mg-btn mg-btn--dark mg-btn--lg">
        Alle Fragen
      </Link>
    </section>
  );
}
