import type { Whereabouts } from "@/lib/kalender-whereabouts";

/** «Wo ist Mauro jetzt?» — aus dem heutigen Datum berechnet. Serverseitig leer, erscheint im Browser. */
export function KalenderNow({ now, flags }: { now: Whereabouts | null; flags: Record<string, string> }) {
  if (!now) return <div className="kal-now kal-now--pending" aria-hidden="true" />;
  const flag = now.countryCode ? flags[now.countryCode] : undefined;

  return (
    <section className={`kal-now${now.away ? " is-away" : " is-home"}`} aria-label="Wo ich gerade bin" aria-live="polite">
      <div className="mg-container kal-now__inner">
        <span className="kal-now__pulse" aria-hidden="true" />
        <div className="kal-now__text">
          <p className="kal-now__label">
            <span className="kal-now__state">{now.away ? "Away" : "Zuhause"}</span>
            {now.label !== "Zuhause" ? <span className="kal-now__sub">{now.label.replace(/^Away · /, "")}</span> : null}
          </p>
          <p className="kal-now__title">
            {flag ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="kal-flag kal-flag--lg" src={flag} alt="" width={27} height={18} />
            ) : null}
            {now.title}
          </p>
          <p className="kal-now__detail">{now.detail}</p>
        </div>
      </div>
    </section>
  );
}
