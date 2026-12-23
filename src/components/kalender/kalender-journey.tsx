"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createBallRenderer, latLonToVec, lookAt, snapToDimple, type BallRenderer } from "@/components/ball/ball-renderer";
import { clamp, drawRoute, easeInOut, mix } from "@/components/ball/route";
import type { KalenderEvent, KalenderTotals } from "@/components/kalender/kalender-view";
import { HOME_BASE } from "@/content/pgtVenueCoordinates";

type Stop = { id: string; lon: number; lat: number; event: KalenderEvent | null; legKm: number };

/** Bildschirmhöhen pro Etappe */
const STEP = 0.55;

const km = (n: number) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "’")} km`;

/** Wattwil, jedes Turnier mit Ort, zurück nach Wattwil. */
function buildStops(events: KalenderEvent[]): Stop[] {
  const home = { lon: HOME_BASE.lon, lat: HOME_BASE.lat, event: null, legKm: 0 };
  const venues = events
    .filter((e) => e.lat != null && e.lon != null)
    .map((e) => ({ id: e.id, lon: e.lon as number, lat: e.lat as number, event: e, legKm: e.legKm ?? 0 }));
  return [{ ...home, id: "start" }, ...venues, { ...home, id: "ziel" }];
}

/** Die Saison als Reise: Der Golfball-Globus dreht sich beim Scrollen von Turnier zu Turnier. */
export function KalenderJourney({ events, totals, homeName }: { events: KalenderEvent[]; totals: KalenderTotals; homeName: string }) {
  const stops = useMemo(() => buildStops(events), [events]);
  const legs = stops.length - 1;
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const ballRef = useRef<HTMLCanvasElement>(null);
  const lineRef = useRef<HTMLCanvasElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    if (!section || !stage || !ballRef.current || !lineRef.current) return;
    const lines = lineRef.current;
    const ctx = lines.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dirs = stops.map((s) => snapToDimple(latLonToVec(s.lat, s.lon)));

    let ball: BallRenderer | null = null;
    let dead = false;
    let visible = true;
    let raf = 0;
    let last = 0;
    let cur = -1;
    let shown = 0;
    let w = 0;
    let h = 0;
    let edge = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const measure = () => {
      w = stage.clientWidth;
      h = stage.clientHeight;
      edge = (cardRef.current?.getBoundingClientRect().right ?? 0) - stage.getBoundingClientRect().left;
      lines.width = Math.round(w * dpr);
      lines.height = Math.round(h * dpr);
      ball?.resize(w, h, dpr);
    };

    function frame(now: number) {
      raf = 0;
      if (dead || !visible || !h) return;
      const dt = Math.min(64, now - last || 16);
      last = now;
      const to = clamp(-section!.getBoundingClientRect().top / (h * STEP), 0, legs);
      cur = cur < 0 || reduce ? to : cur + (to - cur) * (1 - Math.exp(-dt / 95));
      if (Math.abs(to - cur) < 0.0005) cur = to;

      const i = Math.min(legs - 1, Math.floor(cur));
      // Kurz verweilen, dann weiterdrehen
      const k = reduce ? Math.round(cur - i) : easeInOut(clamp((cur - i - 0.25) / 0.75));
      const pos = i + k;
      const a = stops[i];
      const b = stops[i + 1];
      // Kürzester Weg um die Welt
      const dLon = ((b.lon - a.lon + 540) % 360) - 180;
      const m = lookAt(mix(a.lat, b.lat, k), a.lon + dLon * k);

      // Kurze Etappen näher heran, lange Flüge weiter weg
      const near = (s: Stop) => (s.event ? (s.legKm < 2500 ? 1.5 : 1.3) : 1);
      const wide = w >= 900 || w > h;
      const far = clamp(b.legKm / 9000) * 0.28 * Math.sin(Math.PI * k);
      const r = (wide ? Math.min(h * 0.43, w * 0.3) : Math.min(w, h) * 0.47) * mix(near(a), near(b), k) * (1 - far);
      const x = wide ? Math.max(w * 0.7, Math.min(edge + r + 28, w * 0.9)) : w * 0.5;
      const y = wide ? h * 0.53 : h * 0.36;

      ball?.draw({ x, y, r, m, map: 1, logo: 0, logoM: m, stops: dirs.map((v, n) => ({ v, on: clamp(1 - Math.abs(pos - n) * 1.4) })) });
      drawRoute(ctx!, dpr, dirs, m, x, y, r, pos, 1);

      const step = Math.round(pos);
      if (step !== shown) {
        shown = step;
        setActive(step);
      }
      if (cur !== to) schedule();
    }

    const schedule = () => {
      if (!raf && !dead && visible) raf = requestAnimationFrame(frame);
    };
    const ro = new ResizeObserver(() => {
      measure();
      schedule();
    });
    ro.observe(stage);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      schedule();
    });
    io.observe(section);
    window.addEventListener("scroll", schedule, { passive: true });
    createBallRenderer(ballRef.current, "/geo/land-mask.png", "/brand-assets/logos/mauro-gilardi-golf-logo.svg")
      .then((made) => {
        if (dead) return made?.destroy();
        ball = made;
        measure();
        schedule();
      })
      .catch(() => undefined);

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("scroll", schedule);
      ball?.destroy();
    };
  }, [stops, legs]);

  if (stops.length <= 2) return null;

  const ev = stops[Math.min(active, legs)].event;

  return (
    <section ref={sectionRef} className="kj" data-theme="dark" style={{ height: `${(1 + legs * STEP) * 100}svh` }} aria-label="Reise durch die Saison">
      <div ref={stageRef} className="kj__stage">
        <canvas ref={ballRef} className="kj__canvas" aria-hidden="true" />
        <canvas ref={lineRef} className="kj__canvas" aria-hidden="true" />
        <div className="kj__inner">
          <div ref={cardRef} className="kj__card">
            {ev ? (
              <>
                <p className="kj__meta">
                  {ev.kind === "camp" ? "Trainingscamp" : "Turnier"}, Halt {active} von {legs - 1}
                </p>
                <h2 className="kj__title">{ev.name}</h2>
                <p className="kj__dates">{ev.dates}</p>
                <p className="kj__meta">{[ev.place, ev.country].filter(Boolean).join(", ")}</p>
                {ev.legKm != null ? (
                  <p className="kj__meta">
                    {km(ev.legKm)} ab {ev.fromPlace}
                  </p>
                ) : null}
                {ev.url ? (
                  <a className="mg-btn mg-btn--glass" href={ev.url} target="_blank" rel="noopener noreferrer">
                    Turnierseite
                  </a>
                ) : null}
              </>
            ) : (
              <>
                <h2 className="kj__title">{active === 0 ? `Los in ${homeName}.` : `Zurück in ${homeName}.`}</h2>
                <p className="kj__dates">
                  {totals.tournaments} Turniere, {km(totals.totalKm)}.
                </p>
              </>
            )}
          </div>
          <div className="kj__bar" aria-hidden="true">
            <span style={{ width: `${(active / legs) * 100}%` }} />
          </div>
        </div>
      </div>
    </section>
  );
}
