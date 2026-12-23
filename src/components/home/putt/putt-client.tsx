"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Club100JoinButton } from "@/components/club100-join-button";
import { TWINT_PAYLINK_URL } from "@/lib/twint";
import { at, contourPaths, curvePath, GREEN_TALL, GREEN_WIDE, sampleCurve, type GreenShape } from "./green";

export type PuttTier = { id: string; name: string; price: number; benefits: string[] };

type Props = {
  year: number;
  goal: number;
  /** null = Stand nicht verfügbar: dann ohne Ball-Stand und ohne Zahlen */
  committed: number | null;
  tiers: PuttTier[];
};

const MEMBERS: Record<string, string> = {
  hundert: "Mitglieder im 100er Club",
  birdie: "Birdie Members",
  eagle: "Eagle Members",
  albatros: "Albatros Members",
};

const chf = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "’");

function Green({ shape, pct, target, dots }: { shape: GreenShape; pct: number; target: number; dots: number }) {
  const points = useMemo(() => sampleCurve(shape), [shape]);
  const contours = useMemo(() => contourPaths(shape), [shape]);
  const path = useMemo(() => curvePath(shape), [shape]);
  const tall = shape.id === "tall";
  const ball = at(points, pct);
  const hole = points[points.length - 1];
  const R = tall ? 11 : 15;
  const marks = useMemo(() => {
    const from = Math.min(1, target + (tall ? 0.045 : 0.022));
    const to = tall ? 0.965 : 0.98;
    if (from >= to) return [];
    return Array.from({ length: dots }, (_, i) => {
      const q = at(points, from + ((to - from) * (i + 0.5)) / dots);
      return { x: q.x.toFixed(1), y: q.y.toFixed(1) };
    });
  }, [points, target, dots, tall]);
  const dotR = Math.min(tall ? 4 : 5.5, Math.max(0.8, ((1 - target) * (tall ? 520 : 1300)) / dots / 3.4));

  return (
    <svg className={`hn-green hn-green--${shape.id}`} viewBox={`0 0 ${shape.w} ${shape.h}`} aria-hidden="true">
      <defs>
        <radialGradient id={`hn-ball-${shape.id}`} cx="36%" cy="30%" r="75%">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".55" stopColor="#eef0ee" />
          <stop offset="1" stopColor="#9aa39c" />
        </radialGradient>
      </defs>
      <g className="hn-green__contours">
        {contours.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <path d={path} className="hn-green__done" pathLength={1} style={{ strokeDasharray: `${pct.toFixed(4)} 2` }} strokeWidth={tall ? 3 : 4} />
      <g className="hn-green__dots" key={dots}>
        {marks.map((m, i) => (
          <circle key={i} cx={m.x} cy={m.y} r={dotR.toFixed(2)} style={{ animationDelay: `${Math.round((i / dots) * 520)}ms` }} />
        ))}
      </g>
      <g transform={`translate(${hole.x} ${hole.y}) scale(${tall ? 0.72 : 1})`}>
        <ellipse rx="25" ry="13" fill="#03140c" />
        <path d="M-25 0a25 13 0 0 0 50 0" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="1.5" />
        <path d="M2 2 78 34" stroke="#03140c" strokeOpacity=".45" strokeWidth="5" strokeLinecap="round" />
        <path d="M0 2V-168" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        <path d="M2-168C28-182 52-154 92-166L84-112C52-100 28-128 2-114Z" fill="#d71920" />
      </g>
      <g transform={`translate(${ball.x.toFixed(2)} ${ball.y.toFixed(2)})`}>
        <ellipse cx={R * 0.5} cy={R * 0.62} rx={R * 1.15} ry={R * 0.72} fill="#03140c" opacity=".5" />
        <circle r={R} fill={`url(#hn-ball-${shape.id})`} />
      </g>
    </svg>
  );
}

/**
 * Das Saisonbudget als Putt: Der Ball rollt so weit, wie die Saison finanziert ist.
 * Die Punkte bis zum Loch sind die Mitgliedschaften, die beim gewählten Modell noch fehlen.
 */
export function PuttClient({ year, goal, committed, tiers }: Props) {
  const target = committed == null ? 0 : Math.min(1, committed / goal);
  const open = committed == null ? goal : Math.max(0, goal - committed);
  const [pick, setPick] = useState(tiers[1]?.id ?? tiers[0].id);
  const [pct, setPct] = useState(target);
  const ref = useRef<HTMLDivElement>(null);
  const tier = tiers.find((t) => t.id === pick) ?? tiers[0];
  const missing = Math.ceil(open / tier.price);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let done = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (done) return;
        if (!e.isIntersecting) return setPct(0);
        done = true;
        io.disconnect();
        const t0 = performance.now();
        const run = (now: number) => {
          const t = Math.min(1, Math.max(0, now - t0) / 2600);
          // Gleichmässig ausrollend, wie ein echter Putt
          setPct(target * (1 - Math.pow(1 - t, 2.6)));
          if (t < 1) raf = requestAnimationFrame(run);
        };
        raf = requestAnimationFrame(run);
      },
      { threshold: 0.4 },
    );
    if (ref.current) io.observe(ref.current);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [target]);

  const title =
    committed == null
      ? `Hilf mit, die Saison ${year} zu finanzieren.`
      : open > 0
        ? `Noch ${chf(open)} Franken bis ins Loch.`
        : `Eingelocht. Die Saison ${year} ist finanziert.`;

  return (
    <>
      <header className="hn-putt__head">
        <h2 id="support-title" className="hn-h2">
          {title}
        </h2>
        <p>
          Reisen, Startgelder, Training und Coaching: Eine Saison kostet mich rund {chf(goal)} Franken.
          {committed != null && open > 0 ? ` Gönnerinnen und Gönner tragen für ${year} schon ${chf(committed)} davon.` : ""}
        </p>
      </header>

      <div ref={ref} className="hn-putt__green">
        <Green shape={GREEN_WIDE} pct={pct} target={target} dots={Math.max(1, missing)} />
        <Green shape={GREEN_TALL} pct={pct} target={target} dots={Math.max(1, missing)} />
      </div>

      <div className="hn-putt__panel">
        <fieldset className="hn-putt__tiers">
          <legend>Wähle Dein Modell</legend>
          {tiers.map((t) => (
            <label key={t.id} className="hn-tier">
              <input type="radio" name="hn-tier" value={t.id} checked={t.id === pick} onChange={() => setPick(t.id)} />
              <span className="hn-tier__name">{t.name}</span>
              <span className="hn-tier__price">{chf(t.price)} Franken im Jahr</span>
            </label>
          ))}
        </fieldset>

        <div className="hn-putt__detail">
          {committed != null && open > 0 ? (
            <p className="hn-putt__missing" aria-live="polite">
              Noch {missing} {MEMBERS[tier.id] ?? tier.name}, dann fällt der Putt.
            </p>
          ) : null}
          <ul className="hn-putt__benefits">
            {tier.benefits.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
          <div className="hn-putt__actions">
            {tier.id === "hundert" ? (
              <Club100JoinButton className="mg-btn mg-btn--accent mg-btn--lg" track="club100_open">
                Dem {tier.name} beitreten
              </Club100JoinButton>
            ) : (
              <Link href={`/sponsoring?modell=${tier.id}#anfrage`} className="mg-btn mg-btn--accent mg-btn--lg" data-track="tier_join_click" data-track-label={tier.id}>
                {tier.name} werden
              </Link>
            )}
            <a href={TWINT_PAYLINK_URL} target="_blank" rel="noopener noreferrer" className="mg-btn mg-btn--glass mg-btn--lg" data-track="twint_click" data-track-label="home">
              Freier Betrag mit TWINT
            </a>
          </div>
          {tier.benefits.some((b) => b.endsWith("*")) ? <p className="hn-putt__note">* Details und Termine stimme ich persönlich mit Dir ab.</p> : null}
        </div>
      </div>
    </>
  );
}
