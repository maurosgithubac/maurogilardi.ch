import { Scene } from "@/components/scene/scene";
import type { CareerEntry } from "@/content/career";

/** Werdegang als grosses Rad: Beim Scrollen dreht sich Jahr um Jahr nach vorn. Neueste Station zuerst. */
export function ErfolgeTimeline({ entries, title }: { entries: CareerEntry[]; title: string }) {
  return (
    <Scene effect="wheel" className="sc-wheel" theme="dark" length={entries.length * 0.5} lengthPhone={entries.length * 0.42} labelledBy="erfolge-timeline-title">
      <h2 id="erfolge-timeline-title" className="mg-sr-only">
        {title}
      </h2>
      <ol className="sc-wheel__list">
        {entries.map((entry) => (
          <li key={entry.year} className="sc-wheel__item" data-part="item">
            <p className="sc-wheel__year">{entry.year}</p>
            <div className="sc-wheel__body">
              <h3>{entry.title}</h3>
              <ul>
                {entry.details.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>
      <div className="sc-wheel__bar" aria-hidden="true">
        <span data-part="bar" />
      </div>
    </Scene>
  );
}
