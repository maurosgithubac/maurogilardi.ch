"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { apply, createBallRenderer, latLonToVec, lookAt, snapToDimple, type BallRenderer, type Vec3 } from "./ball-renderer";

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
  tourText: string;
};

/** Längen in Bildschirmhöhen */
const FLIGHT = 1.7;
const STEP = 0.62;
const REST = 0.35;

/** Start-Blickrichtung: Pazifik. Dort sitzt das MG-Logo, auf der Weltkarte stört es niemanden. */
const LOGO_LAT = 14;
const LOGO_LON = -152;
const LOGO_M = lookAt(LOGO_LAT, LOGO_LON);

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function slerp(a: Vec3, b: Vec3, t: number): Vec3 {
  const d = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1);
  const w = Math.acos(d);
  if (w < 1e-4) return a;
  const s = Math.sin(w);
  const p = Math.sin((1 - t) * w) / s;
  const q = Math.sin(t * w) / s;
  return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q];
}

/**
 * Titelbild und Tourkalender in einer Bewegung: Der Ball fliegt nach dem Abschlag auf die Kamera zu,
 * füllt das Bild und wird zur Weltkugel, die sich von Termin zu Termin dreht.
 * Ohne WebGL oder ohne JavaScript bleiben Titel und Terminliste normal lesbar.
 */
export function TourFlight({ home, stops, photo, intro, tourTitle, tourText }: Props) {
  const rootRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const ballRef = useRef<HTMLCanvasElement>(null);
  const lineRef = useRef<HTMLCanvasElement>(null);
  const photoRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const tourRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const count = stops.length;
  const lengthVh = 1 + FLIGHT + count * STEP + REST;

  const goTo = useCallback((i: number) => {
    const root = rootRef.current;
    if (!root) return;
    const vh = stageRef.current?.clientHeight ?? window.innerHeight;
    const top = root.getBoundingClientRect().top + window.scrollY + (FLIGHT + (i + 1) * STEP) * vh;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
  }, []);

  useEffect(() => {
    const root = rootRef.current!;
    const stage = stageRef.current!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const ctx = lineRef.current!.getContext("2d")!;

    const points = [home, ...stops];
    const dirs = points.map((p) => snapToDimple(latLonToVec(p.lat, p.lon)));

    let ball: BallRenderer | null = null;
    let dead = false;
    let raf = 0;
    let visible = true;
    let w = 0;
    let h = 0;
    let listEdge = 0;
    let quality = Math.min(window.devicePixelRatio || 1, 2);
    let lineDpr = quality;
    let cur = -1;
    let shown = -1;
    let last = 0;
    let slow = 0;
    let born = 0;
    let dirty = true;
    const ptr = { x: 0, y: 0, tx: 0, ty: 0 };

    const measure = () => {
      w = stage.clientWidth;
      h = stage.clientHeight;
      const list = tourRef.current!.firstElementChild!.getBoundingClientRect();
      listEdge = list.right - stage.getBoundingClientRect().left;
      ball?.resize(w, h, quality);
      lineDpr = Math.min(window.devicePixelRatio || 1, 2);
      lineRef.current!.width = Math.round(w * lineDpr);
      lineRef.current!.height = Math.round(h * lineDpr);
      dirty = true;
    };

    /** Scrollposition in Bildschirmhöhen seit Beginn der Bühne */
    const target = () => clamp(-root.getBoundingClientRect().top / (h || 1), 0, lengthVh - 1);

    function drawLines(m: ReturnType<typeof lookAt>, x: number, y: number, r: number, pos: number, alpha: number) {
      const c = lineRef.current!;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, c.width, c.height);
      if (alpha <= 0.01) return;
      ctx.setTransform(lineDpr, 0, 0, lineDpr, 0, 0);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (let i = 0; i < dirs.length - 1; i++) {
        const t = clamp(pos - i);
        if (t <= 0) break;
        const a = dirs[i];
        const b = dirs[i + 1];
        const angle = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
        const lift = 0.05 + angle * 0.2;
        const steps = 48;
        ctx.beginPath();
        let pen = false;
        for (let s = 0; s <= steps * t; s++) {
          const k = s / steps;
          const v = slerp(a, b, k);
          const up = 1 + Math.sin(Math.PI * k) * lift;
          const e = apply(m, [v[0] * up, v[1] * up, v[2] * up]);
          const hidden = e[2] < 0 && Math.hypot(e[0], e[1]) < 1;
          if (hidden) {
            pen = false;
            continue;
          }
          const px = x + e[0] * r;
          const py = y - e[1] * r;
          if (pen) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
          pen = true;
        }
        ctx.strokeStyle = `rgba(215,25,32,${alpha * (i + 1 >= pos - 0.01 ? 1 : 0.5)})`;
        ctx.lineWidth = Math.max(2, r * 0.0075);
        ctx.stroke();
      }
      // Ziel-Ring
      const near = Math.round(pos);
      const settle = 1 - clamp(Math.abs(pos - near) * 5);
      const e = apply(m, dirs[near]);
      if (e[2] > 0 && settle > 0) {
        ctx.beginPath();
        ctx.arc(x + e[0] * r, y - e[1] * r, r * mix(0.11, 0.055, settle), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(215,25,32,${alpha * settle})`;
        ctx.lineWidth = Math.max(1.5, r * 0.006);
        ctx.stroke();
      }
    }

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
      const f = clamp(cur / FLIGHT);
      const leg = Math.max(0, cur - FLIGHT) / STEP;
      const step = Math.min(count, Math.floor(leg));
      const pos = reduce ? Math.round(clamp(leg, 0, count)) : Math.min(count, step + easeInOut(clamp((leg - step - 0.3) / 0.7)));

      // Kugel in der Karten-Phase
      const at = clamp(pos, 0, count);
      const i0 = Math.min(count, Math.floor(at));
      const i1 = Math.min(count, i0 + 1);
      const k = at - i0;
      const lat = mix(points[i0].lat, points[i1].lat, k);
      const lon = mix(points[i0].lon, points[i1].lon, k);
      const hop = Math.sin(Math.PI * k);
      const arrive = clamp(at);
      const mapR = (wide ? Math.min(h * 0.43, w * 0.3) : min * 0.47) * mix(1, 1.3, arrive) * (1 - hop * 0.1);
      // Auf dem Desktop bleibt links Platz für die Terminliste
      const mapX = wide ? Math.max(w * 0.7, listEdge + mapR + 28) : w * 0.5;
      const mapY = wide ? h * 0.53 : h * 0.36;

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
      const spin = smooth(0, 1, f);
      const vLat = mix(LOGO_LAT + (Math.sin(drift * 2.1) * 7 - ptr.y * 14) * idle, lat, spin);
      const vLon = mix(LOGO_LON - 360 + (Math.sin(drift * 1.6) * 11 - ptr.x * 20) * idle - (1 - launch) * 540, lon, Math.pow(spin, 1.15));
      const roll = mix(-0.16, 0, spin) + Math.sin(f * Math.PI) * 0.5;
      const m = !reduce ? lookAt(vLat, vLon, roll) : f > 0.5 ? lookAt(lat, lon) : LOGO_M;
      const map = reduce ? (f > 0.5 ? 1 : 0) : smooth(0.5, 0.74, f);
      if (reduce) {
        const isMap = f > 0.5;
        r = isMap ? mapR : r0;
        x = isMap ? mapX : x0;
        y = isMap ? mapY : y0;
      }

      ball?.draw({
        x, y, r, map, m,
        logo: 1 - smooth(0.3, 0.5, f),
        logoM: LOGO_M,
        stops: dirs.map((v, i) => ({ v, on: i <= pos + 0.05 ? clamp(1 - Math.abs(pos - i) * 1.4) : 0 })),
      });
      drawLines(m, x, y, r, pos, reduce ? map : smooth(0.94, 1, f));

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
      const idx = Math.round(pos);
      if (idx !== shown) {
        shown = idx;
        setActive(idx);
      }

      // Auflösung senken, falls die Grafikkarte nicht mitkommt
      if (ball && cur !== to) {
        slow = dt > 26 ? slow + 1 : Math.max(0, slow - 0.5);
        if (slow > 14 && quality > 0.8) {
          quality = Math.max(0.75, quality * 0.72);
          slow = 0;
          ball.resize(w, h, quality);
        }
      }
      dirty = false;
      if (cur !== to || (f < 0.12 && !reduce)) schedule();
    }

    const schedule = () => {
      if (!raf && !dead && visible) raf = requestAnimationFrame(frame);
    };
    const onScroll = () => schedule();
    const onMove = (e: PointerEvent) => {
      ptr.tx = (e.clientX / w) * 2 - 1;
      ptr.ty = (e.clientY / h) * 2 - 1;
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
    if (fine && !reduce) window.addEventListener("pointermove", onMove, { passive: true });

    createBallRenderer(ballRef.current!, "/geo/land-mask.png", "/brand-assets/logos/mauro-gilardi-golf-logo.svg")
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
      ball?.destroy();
    };
  }, [home, stops, count, lengthVh]);

  return (
    <section ref={rootRef} className="hn-flight" data-theme="dark" aria-label="Start" style={{ ["--hn-len" as string]: lengthVh }}>
      <span id="termine" className="hn-flight__anchor" style={{ top: `calc(100svh * ${FLIGHT + 0.02})` }} aria-hidden="true" />
      <div ref={stageRef} className="hn-flight__stage">
        <div ref={photoRef} className="hn-flight__photo">
          {photo}
        </div>
        <canvas ref={ballRef} className="hn-flight__ball" aria-hidden="true" />
        <canvas ref={lineRef} className="hn-flight__lines" aria-hidden="true" />
        <div ref={introRef} className="hn-flight__intro">
          {intro}
        </div>
        <div ref={tourRef} className="hn-tour">
          <div className="hn-tour__inner">
            <h2 className="hn-tour__title">{tourTitle}</h2>
            <p className="hn-tour__text">{tourText}</p>
            <ol className="hn-tour__list" aria-label="Nächste Termine">
              {stops.map((s, i) => (
                <li key={s.id} data-on={active === i + 1 ? "true" : undefined}>
                  <button type="button" onClick={() => goTo(i)} aria-current={active === i + 1 ? "true" : undefined}>
                    <span className="hn-tour__date">{s.dates}</span>
                    <span className="hn-tour__name">{s.name}</span>
                    <span className="hn-tour__place">{s.place}</span>
                  </button>
                </li>
              ))}
            </ol>
            <Link href="/kalender" className="mg-btn mg-btn--glass">
              Ganzer Kalender
            </Link>
          </div>
        </div>
      </div>
      <noscript>
        <style>{`.hn .hn-flight{height:auto}.hn-flight__stage{position:relative;height:auto;padding-top:100svh}.hn-flight__photo,.hn-flight__intro{bottom:auto;height:100svh}.hn-tour{position:relative;opacity:1;visibility:visible}`}</style>
      </noscript>
    </section>
  );
}
