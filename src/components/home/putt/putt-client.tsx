"use client";

import Link from "next/link";
import { memo, useEffect, useRef, useState } from "react";
import { Club100JoinButton } from "@/components/club100-join-button";
import { at, contourPaths, curvePath, GREEN_TALL, GREEN_WIDE, sampleCurve, } from "./green";

export type PuttTier = { id: string; name: string; price: number };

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

const SHAPES = [GREEN_WIDE, GREEN_TALL].map((shape) => ({
  shape,
  points: sampleCurve(shape),
  contours: contourPaths(shape),
  path: curvePath(shape),
}));
type Shape = (typeof SHAPES)[number];

const doneDash = (p: number) => `${p.toFixed(4)} 2`;
const shareDash = (p: number, share: number) => `0 ${p.toFixed(4)} ${share.toFixed(4)} 2`;

/** Zeichnet nur, wenn sich das Modell ändert. Den Ball bewegt die Animation direkt, ohne React. */
const Green = memo(function Green({ data, funded, share, dots }: { data: Shape; funded: number; share: number; dots: number }) {
  const { shape, points, contours, path } = data;
  const tall = shape.id === "tall";
  const target = Math.min(1, funded + share);
  const ball = at(points, target);
  const hole = points[points.length - 1];
  const R = tall ? 11 : 15;
  const from = Math.min(1, target + (tall ? 0.045 : 0.022));
  const to = tall ? 0.965 : 0.98;
  const marks =
    from >= to
      ? []
      : Array.from({ length: dots }, (_, i) => {
          const q = at(points, from + ((to - from) * (i + 0.5)) / dots);
          return { x: q.x.toFixed(1), y: q.y.toFixed(1) };
        });
  const dotR = Math.min(tall ? 4 : 5.5, Math.max(0.8, ((1 - target) * (tall ? 520 : 1300)) / Math.max(1, dots) / 3.4));

  return (
    <svg className={`hn-green hn-green--${shape.id}`} viewBox={`0 0 ${shape.w} ${shape.h}`} aria-hidden="true">
      <defs>
        <radialGradient id={`hn-ball-${shape.id}`} cx="36%" cy="30%" r="75%">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".55" stopColor="#ededed" />
          <stop offset="1" stopColor="#8f8f8f" />
        </radialGradient>
      </defs>
      <g className="hn-green__contours">
        {contours.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <path d={path} className="hn-green__done" pathLength={1} strokeDasharray={doneDash(funded)} strokeWidth={tall ? 3 : 4} />
      <path d={path} className="hn-green__share" pathLength={1} strokeDasharray={shareDash(funded, share)} strokeWidth={tall ? 5 : 6} />
      <g className="hn-green__dots">
        {marks.map((m, i) => (
          <circle key={i} cx={m.x} cy={m.y} r={dotR.toFixed(2)} />
        ))}
      </g>
      <g transform={`translate(${hole.x} ${hole.y}) scale(${tall ? 0.72 : 1})`}>
        <ellipse rx="25" ry="13" fill="#000" />
        <path d="M-25 0a25 13 0 0 0 50 0" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="1.5" />
        <path d="M2 2 78 34" stroke="#000" strokeOpacity=".45" strokeWidth="5" strokeLinecap="round" />
        <path d="M0 2V-168" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        <path d="M2-168C28-182 52-154 92-166L84-112C52-100 28-128 2-114Z" fill="#d71920" />
      </g>
      <g className="hn-green__ball" transform={`translate(${ball.x.toFixed(2)} ${ball.y.toFixed(2)})`}>
        <ellipse cx={R * 0.5} cy={R * 0.62} rx={R * 1.15} ry={R * 0.72} fill="#000" opacity=".5" />
        <circle r={R} data-ball-stop="putt" fill={`url(#hn-ball-${shape.id})`} />
      </g>
    </svg>
  );
});

/**
 * Das Saisonbudget als Putt: Der Ball rollt so weit, wie die Saison finanziert ist.
 * Die Punkte bis zum Loch sind die Mitgliedschaften, die beim gewählten Modell noch fehlen.
 */
export function PuttClient({ year, goal, committed, tiers }: Props) {
  const target = committed == null ? 0 : Math.min(1, committed / goal);
  const open = committed == null ? goal : Math.max(0, goal - committed);
  const [pick, setPick] = useState(tiers[1]?.id ?? tiers[0].id);
  const ref = useRef<HTMLDivElement>(null);
  const tier = tiers.find((t) => t.id === pick) ?? tiers[0];
  const missing = Math.ceil(open / tier.price);
  // So weit rollt der Ball mit dem gewählten Modell
  const share = Math.min(1 - target, tier.price / goal);
  const motion = useRef({ pct: target, share, raf: 0, rolled: false });

  /** Ball und Linien direkt setzen: flüssig auch auf dem Handy */
  const paint = () => {
    const { pct, share: part } = motion.current;
    ref.current?.querySelectorAll("svg").forEach((svg, i) => {
      const q = at(SHAPES[i].points, Math.min(1, pct + part));
      svg.querySelector(".hn-green__done")!.setAttribute("stroke-dasharray", doneDash(pct));
      svg.querySelector(".hn-green__share")!.setAttribute("stroke-dasharray", shareDash(pct, part));
      svg.querySelector(".hn-green__ball")!.setAttribute("transform", `translate(${q.x.toFixed(2)} ${q.y.toFixed(2)})`);
    });
  };

  const run = (ms: number, step: (t: number) => void, then?: () => void) => {
    cancelAnimationFrame(motion.current.raf);
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, now - t0) / ms);
      step(t);
      paint();
      if (t < 1) motion.current.raf = requestAnimationFrame(tick);
      else then?.();
    };
    motion.current.raf = requestAnimationFrame(tick);
  };

  const rollShare = (to: number) => {
    const from = motion.current.share;
    run(700, (t) => {
      motion.current.share = from + (to - from) * (1 - Math.pow(1 - t, 3));
    });
  };

  // Beim ersten Hinscrollen rollt der Putt los, danach kommt der eigene Beitrag in Rot dazu
  useEffect(() => {
    const m = motion.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      m.rolled = true;
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (m.rolled) return;
        if (!e.isIntersecting) {
          m.pct = 0;
          m.share = 0;
          return paint();
        }
        m.rolled = true;
        io.disconnect();
        run(
          2400,
          (t) => {
            m.pct = target * (1 - Math.pow(1 - t, 2.6));
          },
          () => rollShare(shareRef.current),
        );
      },
      { threshold: 0.35 },
    );
    if (ref.current) io.observe(ref.current);
    return () => {
      io.disconnect();
      cancelAnimationFrame(m.raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  const shareRef = useRef(share);
  useEffect(() => {
    if (shareRef.current === share) return;
    shareRef.current = share;
    const m = motion.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      m.share = share;
      return paint();
    }
    // React hat die Linie eben auf den Endwert gesetzt, die Animation startet beim alten Stand
    m.pct = m.rolled ? target : m.pct;
    paint();
    if (m.rolled) rollShare(share);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [share]);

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
      </header>

      <div ref={ref} className="hn-putt__green">
        {SHAPES.map((data) => (
          <Green key={data.shape.id} data={data} funded={target} share={share} dots={Math.max(0, missing - 1)} />
        ))}
      </div>

      <div className="hn-putt__panel">
        <fieldset className="hn-putt__tiers">
          <legend>Wähle dein Modell</legend>
          {tiers.map((t) => (
            <label key={t.id} className="hn-tier">
              <input type="radio" name="hn-tier" value={t.id} checked={t.id === pick} onChange={() => setPick(t.id)} />
              <span className="hn-tier__name">{t.name}</span>
              <span className="hn-tier__price">{chf(t.price)} im Jahr</span>
            </label>
          ))}
        </fieldset>

        <div className="hn-putt__detail">
          {committed != null && open > 0 ? (
            <p className="hn-putt__missing" aria-live="polite">
              Noch {missing} {MEMBERS[tier.id] ?? tier.name}, dann fällt der Putt.
            </p>
          ) : null}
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
          </div>
        </div>
      </div>
    </>
  );
}
