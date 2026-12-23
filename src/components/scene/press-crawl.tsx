import type { ReactNode } from "react";
import { DotTitle } from "@/components/scene/dot-title";
import { Scene } from "@/components/scene/scene";
import { enrichAndSortPressItems } from "@/content/media-press";

/** Echte Schlagzeilen, die nach hinten weglaufen. Jede führt zum Bericht. */
export function PressCrawl({ title, titleId, action, count = 9 }: { title: string; titleId: string; action?: ReactNode; count?: number }) {
  const items = enrichAndSortPressItems().slice(0, count);
  return (
    <Scene effect="crawl" className="sc-crawl" length={count * 0.24} lengthPhone={count * 0.2} labelledBy={titleId}>
      <h2 id={titleId} className="mg-sr-only">
        {title}
      </h2>
      <ol className="sc-crawl__sheet" data-part="sheet">
        {items.map((item) => (
          <li key={item.href}>
            <a href={item.href} target="_blank" rel="noopener noreferrer">
              <span className="sc-crawl__source">{item.outletLabel}</span>
              <span className="sc-crawl__head">{item.title}</span>
            </a>
          </li>
        ))}
      </ol>
      <div className="sc-crawl__foot">
        <p className="sc-title" aria-hidden="true">
          <DotTitle text={title} at="0.02,1" />
        </p>
        {action}
      </div>
    </Scene>
  );
}
