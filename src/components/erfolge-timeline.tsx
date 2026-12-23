import type { CareerEntry } from "@/content/career";

/** Werdegang als Liste: links das Jahr, rechts was passiert ist. Neueste Station zuerst. */
export function ErfolgeTimeline({ entries }: { entries: CareerEntry[] }) {
  return (
    <ol className="mg-years">
      {entries.map((entry) => (
        <li key={entry.year} className="mg-years__item">
          <p className="mg-years__year">{entry.year}</p>
          <div className="mg-years__body">
            <h3 className="mg-years__title">{entry.title}</h3>
            <ul>
              {entry.details.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ol>
  );
}
