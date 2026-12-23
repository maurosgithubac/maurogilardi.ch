"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createBallRenderer, latLonToVec, lookAt, snapToDimple, type BallRenderer } from "@/components/ball/ball-renderer";
import { clamp, createPacer, drawRoute, easeInOut, mix, smooth, swipePosition, SWIPE_QUERY } from "@/components/ball/route";

export type FlightStop = {
  id: string;
  name: string;
  dates: string;
  place: string;
  lat: number;
  lon: number;
};

type Props = {
  home: { name: string; lat: number; lon: number };
  stops: FlightStop[];
  /** Fertig gerendertes Titelbild und Titeltext (Server) */
  photo: ReactNode;
  intro: ReactNode;
  tourTitle: string;
};

/** Längen in Bildschirmhöhen */
const FLIGHT = 1.7;
/** Jeder Termin: kurz scrollen, die Reihe läuft seitlich weiter */
const STEP = 0.2;
const ARRIVE = 0.5;
const REST = 0.35;
/** Handy: kürzerer Flug, danach wischt man durch die Termine */
const FLIGHT_SWIPE = 1.25;
const LENGTH_SWIPE = 1 + FLIGHT_SWIPE + ARRIVE + 0.3;

/** Start-Blickrichtung: Pazifik */
const START_LAT = 14;
const START_LON = -152;
const START_M = lookAt(START_LAT, START_LON);

/**
 * Titelbild und Tourkalender in einer Bewegung: Der Ball fliegt nach dem Abschlag auf die Kamera zu,
 * füllt das Bild und wird zur Weltkugel. Darunter steht das laufende oder nächste Turnier (bei mehreren Stopps laufen sie seitlich durch).
 * Ohne WebGL oder ohne JavaScript bleiben Titel und Terminliste normal lesbar.
 */
export function TourFlight({ home, stops, photo, intro, tourTitle }: Props) {
  const rootRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const ballRef = useRef<HTMLCanvasElement>(null);
  const lineRef = useRef<HTMLCanvasElement>(null);
  const photoRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const tourRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLOListElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(0);
  const count = stops.length;
  const lengthVh = 1 + FLIGHT + ARRIVE + Math.max(0, count - 1) * STEP + REST;

  const goTo = useCallback((i: number) => {
    const root = rootRef.current;
    if (!root) return;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    const track = trackRef.current!;
    if (window.matchMedia(SWIPE_QUERY).matches) {
      const card = track.children[i] as HTMLElement;
      track.scrollTo({ left: card.offsetLeft - (track.children[0] as HTMLElement).offsetLeft, behavior });
      return;
    }
    const vh = stageRef.current?.clientHeight ?? window.innerHeight;
    const top = root.getBoundingClientRect().top + window.scrollY + (FLIGHT + ARRIVE + i * STEP) * vh;
    window.scrollTo({ top, behavior });
  }, []);

  useEffect(() => {
    const root = rootRef.current!;
    const stage = stageRef.current!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const swipeMedia = window.matchMedia(SWIPE_QUERY);
    const track = trackRef.current!;
    const ctx = lineRef.current!.getContext("2d")!;

    const points = [home, ...stops];
    const worn = stage.getElementsByClassName("season-on-ball") as HTMLCollectionOf<HTMLElement>;
    const dirs = points.map((p) => snapToDimple(latLonToVec(p.lat, p.lon)));

    let ball: BallRenderer | null = null;
    let dead = false;
    let raf = 0;
    let visible = true;
    let w = 0;
    let h = 0;
    /** Abstand von Karte zu Karte */
    let cardStep = 0;
    let swipe = false;
    let swiped = 0;
    let lineDpr = 1;
    const pacer = createPacer(Math.min(window.devicePixelRatio || 1, fine ? 2 : 1.75));
    let cur = -1;
    let shown = -1;
    let last = 0;
    let born = 0;
    let dirty = true;
    const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
    /** Ball mit dem Finger andrehen */
    const flick = { on: false, x: 0, turn: 0, speed: 0 };

    const measure = () => {
      swipe = swipeMedia.matches;
      w = stage.clientWidth;
      h = stage.clientHeight;
      const [a, b] = track.children as unknown as HTMLElement[];
      cardStep = a && b ? b.offsetLeft - a.offsetLeft : 0;
      ball?.resize(w, h, pacer.quality);
      lineDpr = Math.min(window.devicePixelRatio || 1, 2);
      lineRef.current!.width = Math.round(w * lineDpr);
      lineRef.current!.height = Math.round(h * lineDpr);
      dirty = true;
    };

    /** Scrollposition in Bildschirmhöhen seit Beginn der Bühne */
    const target = () => clamp(-root.getBoundingClientRect().top / (h || 1), 0, (swipe ? LENGTH_SWIPE : lengthVh) - 1);

    function frame(now: number) {
      raf = 0;
      if (dead || !visible) return;
      const dt = Math.min(64, now - last || 16);
      last = now;
      const to = target();
      if (cur < 0 || reduce) cur = to;
      else cur += (to - cur) * (1 - Math.exp(-dt / 95));
      if (Math.abs(to - cur) < 0.0004) cur = to;

      ptr.x += (ptr.tx - ptr.x) * 0.06;
      ptr.y += (ptr.ty - ptr.y) * 0.06;

      const wide = w >= 900 || w > h;
      const min = Math.min(w, h);
      const flight = swipe ? FLIGHT_SWIPE : FLIGHT;
      const f = clamp(cur / flight);
      // Zuerst von daheim zum ersten Termin, danach Termin für Termin
      const gone = Math.max(0, cur - flight);
      const leg = gone < ARRIVE ? gone / ARRIVE : 1 + (gone - ARRIVE) / STEP;
      const step = Math.min(count, Math.floor(leg));
      let pos = reduce ? Math.round(clamp(leg, 0, count)) : Math.min(count, step + easeInOut(clamp(leg - step)));
      let swipeTo = 0;
      if (swipe && count > 0) {
        // Der Globus folgt dem Finger, minimal geglättet
        swipeTo = swipePosition(track);
        swiped += (swipeTo - swiped) * (reduce ? 1 : 1 - Math.exp(-dt / 38));
        if (Math.abs(swipeTo - swiped) < 0.0008) swiped = swipeTo;
        const first = easeInOut(clamp(leg));
        pos = swiped > 0 ? 1 + swiped : first;
      }

      // Kugel in der Karten-Phase
      const at = clamp(pos, 0, count);
      const i0 = Math.min(count, Math.floor(at));
      const i1 = Math.min(count, i0 + 1);
      const k = at - i0;
      const lat = mix(points[i0].lat, points[i1].lat, k);
      const lon = points[i0].lon + (((points[i1].lon - points[i0].lon + 540) % 360) - 180) * k;
      const hop = Math.sin(Math.PI * k);
      const arrive = clamp(at);
      const mapR = (wide ? Math.min(h * 0.4, w * 0.27) : min * 0.47) * mix(1, 1.3, arrive) * (1 - hop * 0.1);
      const mapX = wide ? w * 0.66 : w * 0.5;
      const mapY = wide ? h * 0.47 : h * 0.35;

      // Ball beim Abschlag
      const r0Full = wide ? Math.min(h * 0.105, w * 0.066) : min * 0.125;
      // Auftakt: Der Ball kommt vom Tee und steigt an seinen Platz
      const launch = reduce || !born ? 1 : 1 - Math.pow(1 - clamp((now - born) / 1700), 4);
      const x0 = mix(wide ? w * 0.7 : w * 0.62, wide ? w * 0.455 : w * 0.8, launch);
      const y0 = mix(wide ? h * 0.93 : h * 0.66, wide ? h * 0.25 : h * 0.2, launch);

      const r0 = r0Full * mix(0.06, 1, launch);
      const full = Math.hypot(w, h) * 0.72;
      const grow = clamp(f / 0.5);
      const back = clamp((f - 0.52) / 0.48);
      const g = grow * grow * grow;
      const b = easeInOut(back);
      let r = Math.exp(mix(Math.log(r0), Math.log(full), Math.pow(grow, 1.6)));
      let x = mix(x0, w * 0.5, smooth(0, 1, grow)) - Math.sin(grow * Math.PI) * w * 0.05;
      let y = mix(y0, h * 0.5, g) - Math.sin(Math.min(1, grow * 1.4) * Math.PI) * h * 0.07;
      if (back > 0) {
        r = Math.exp(mix(Math.log(full), Math.log(mapR), b));
        x = mix(w * 0.5, mapX, b);
        y = mix(h * 0.5, mapY, b);
      }

      const drift = reduce ? 0 : now * 0.00022;
      const idle = 1 - smooth(0, 0.12, f);
      if (!flick.on) {
        flick.turn += flick.speed * dt;
        flick.speed *= Math.exp(-dt / 700);
        // Dreht aus und kehrt in die Ausgangslage zurück
        if (Math.abs(flick.speed) < 0.02) flick.turn *= Math.exp(-dt / 900);
      }
      flick.turn = ((((flick.turn + 180) % 360) + 360) % 360) - 180;
      const spin = smooth(0, 1, f);
      const vLat = mix(START_LAT + (Math.sin(drift * 2.1) * 7 - ptr.y * 14) * idle, lat, spin);
      const vLon = mix(START_LON - 360 + (Math.sin(drift * 1.6) * 11 - ptr.x * 20 - flick.turn) * idle - (1 - launch) * 540, lon, Math.pow(spin, 1.15));
      const roll = mix(-0.16, 0, spin) + Math.sin(f * Math.PI) * 0.5;
      const m = !reduce ? lookAt(vLat, vLon, roll) : f > 0.5 ? lookAt(lat, lon) : START_M;
      const map = reduce ? (f > 0.5 ? 1 : 0) : smooth(0.5, 0.64, f);
      if (reduce) {
        const isMap = f > 0.5;
        r = isMap ? mapR : r0;
        x = isMap ? mapX : x0;
        y = isMap ? mapY : y0;
      }

      ball?.draw({
        x, y, r, map, m,
        stops: dirs.map((v, i) => ({ v, on: i <= pos + 0.05 ? clamp(1 - Math.abs(pos - i) * 1.4) : 0 })),
      });
      // Was am Ball hängt (Feiertage, components/season), fliegt mit. 100 Einheiten = Radius
      for (const el of worn) el.style.transform = `translate3d(${x}px,${y}px,0) scale(${r / 100})`;
      drawRoute(ctx, lineDpr, dirs, m, x, y, r, pos, reduce ? map : smooth(0.94, 1, f));

      // Foto, Titel und Terminliste
      const out = reduce ? (f > 0.5 ? 1 : 0) : smooth(0.02, 0.34, f);
      introRef.current!.style.opacity = String(1 - out);
      introRef.current!.style.transform = `translate3d(0,${-out * 60}px,0)`;
      introRef.current!.style.visibility = out > 0.99 ? "hidden" : "visible";
      const covered = reduce ? f > 0.5 : f > 0.5;
      photoRef.current!.style.transform = reduce ? "" : `scale(${1 + g * 0.16})`;
      photoRef.current!.style.visibility = covered ? "hidden" : "visible";
      const inn = reduce ? (f > 0.5 ? 1 : 0) : smooth(0.86, 1, f);
      tourRef.current!.style.opacity = String(inn);
      tourRef.current!.style.visibility = inn < 0.01 ? "hidden" : "visible";
      // Desktop: Die Reihe läuft beim Scrollen seitlich mit
      const strip = Math.max(0, pos - 1);
      track.style.transform = swipe ? "" : `translate3d(${-strip * cardStep}px,0,0)`;
      barRef.current!.style.transform = `scaleX(${count > 1 ? strip / (count - 1) : 1})`;
      const idx = Math.max(swipe ? 1 : 0, Math.round(pos));
      if (idx !== shown) {
        shown = idx;
        setActive(idx);
      }

      if (ball && (cur !== to || swiped !== swipeTo) && pacer.tick(dt)) ball.resize(w, h, pacer.quality);
      dirty = false;
      if (cur !== to || swiped !== swipeTo || (f < 0.12 && !reduce)) schedule();
    }

    const schedule = () => {
      if (!raf && !dead && visible) raf = requestAnimationFrame(frame);
    };
    const onScroll = () => schedule();
    const onMove = (e: PointerEvent) => {
      ptr.tx = (e.clientX / w) * 2 - 1;
      ptr.ty = (e.clientY / h) * 2 - 1;
    };

    const onDown = (e: PointerEvent) => {
      if ((e.target as Element).closest("a,button") || cur > 0.15) return;
      flick.on = true;
      flick.x = e.clientX;
      flick.speed = 0;
    };
    const onDrag = (e: PointerEvent) => {
      if (!flick.on) return;
      const turn = (e.clientX - flick.x) * 0.55;
      flick.x = e.clientX;
      flick.turn += turn;
      flick.speed = mix(flick.speed, clamp(turn / 16, -1.4, 1.4), 0.5);
    };
    const onUp = () => {
      flick.on = false;
    };

    root.dataset.ready = "true";
    const ro = new ResizeObserver(() => {
      measure();
      schedule();
    });
    ro.observe(stage);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      last = performance.now();
      schedule();
    });
    io.observe(root);
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    track.addEventListener("scroll", onScroll, { passive: true });
    if (!reduce) {
      stage.addEventListener("pointerdown", onDown, { passive: true });
      stage.addEventListener("pointermove", onDrag, { passive: true });
      window.addEventListener("pointerup", onUp, { passive: true });
      window.addEventListener("pointercancel", onUp, { passive: true });
    }
    if (fine && !reduce) window.addEventListener("pointermove", onMove, { passive: true });

    createBallRenderer(ballRef.current!, "/geo/land-mask.png")
      .then((b) => {
        if (dead) return b?.destroy();
        ball = b;
        born = performance.now() + 150;
        measure();
        if (b) root.dataset.ball = "true";
        schedule();
      })
      .catch(() => {
        /* Ohne Ball bleiben Titel und Termine bestehen */
      });
    if (dirty) schedule();

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onMove);
      track.removeEventListener("scroll", onScroll);
      stage.removeEventListener("pointerdown", onDown);
      stage.removeEventListener("pointermove", onDrag);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      ball?.destroy();
    };
  }, [home, stops, count, lengthVh]);

  return (
    <section ref={rootRef} className="hn-flight" data-ball-scene="" data-theme="dark" aria-label="Start" style={{ ["--hn-len" as string]: lengthVh, ["--hn-len-swipe" as string]: LENGTH_SWIPE, ["--hn-at" as string]: FLIGHT + ARRIVE, ["--hn-at-swipe" as string]: FLIGHT_SWIPE + ARRIVE }}>
      <span id="termine" className="hn-flight__anchor" aria-hidden="true" />
      <div ref={stageRef} className="hn-flight__stage">
        <div ref={photoRef} className="hn-flight__photo">
          {photo}
        </div>
        <canvas ref={ballRef} className="hn-flight__ball" aria-hidden="true" />
        <canvas ref={lineRef} className="hn-flight__lines" aria-hidden="true" />
        {/* Hier löst sich der Ball für den Rest der Seite */}
        <span className="mg-ball-far hn-flight__exit" data-ball-stop="far" data-ball-at="0,1" aria-hidden="true" />
        <div ref={introRef} className="hn-flight__intro">
          {intro}
        </div>
        <div ref={tourRef} className="hn-tour">
          <div className="hn-tour__inner">
            <h2 className="hn-tour__title">{tourTitle}</h2>
            {count > 1 ? <p className="hn-tour__count">{count} Termine</p> : null}
            <Link href="/kalender" className="mg-btn mg-btn--glass hn-tour__cta">
              Zum Kalender
            </Link>
          </div>
          {/* Alle Termine nebeneinander: am Handy wischen, am Computer weiterscrollen. Der Globus dreht mit. */}
          <ol ref={trackRef} className={`mg-globe-track hn-strip${count === 1 ? " hn-strip--single" : ""}`} aria-label={count === 1 ? tourTitle : "Alle Termine"}>
            {stops.map((s, i) =>
              count === 1 ? (
                // Ein einziges Turnier: Die Karte führt direkt zum Kalender
                <li key={s.id} data-on="true">
                  <Link href="/kalender">
                    <span className="mg-globe-track__date">{s.dates}</span>
                    <span className="mg-globe-track__name">{s.name}</span>
                    <span>{s.place}</span>
                  </Link>
                </li>
              ) : (
                <li key={s.id} data-on={active === i + 1 ? "true" : undefined}>
                  <button type="button" onClick={() => goTo(i)} aria-current={active === i + 1 ? "true" : undefined}>
                    <span className="mg-globe-track__date">{s.dates}</span>
                    <span className="mg-globe-track__name">{s.name}</span>
                    <span>{s.place}</span>
                  </button>
                </li>
              ),
            )}
          </ol>
          <div className="hn-tour__bar" aria-hidden="true" hidden={count <= 1}>
            <span ref={barRef} />
          </div>
        </div>
      </div>
      <noscript>
        <style>{`.hn .hn-flight{height:auto}.hn-flight__stage{position:relative;height:auto;padding-top:100svh}.hn .hn-strip{position:static;flex-wrap:wrap;width:auto}.hn-flight__photo,.hn-flight__intro{bottom:auto;height:100svh}.hn-tour{position:relative;opacity:1;visibility:visible}`}</style>
      </noscript>
    </section>
  );
}
