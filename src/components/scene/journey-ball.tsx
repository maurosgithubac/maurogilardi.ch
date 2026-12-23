"use client";

import { useEffect, useRef } from "react";
import { createBallRenderer, lookAt, type BallRenderer } from "@/components/ball/ball-renderer";
import { clamp, easeInOut, mix, smooth } from "@/components/ball/route";
import { LIVE_QUERY } from "@/components/scene/scene";

const LOGO = lookAt(14, -152);

/**
 * dot  = Punkt eines Titels, der Ball bleibt dort liegen
 * putt = Ball auf dem Putting-Grün, dort übernimmt die Zeichnung
 * far  = weit hinten im Bild, der Ball ist nicht zu sehen
 * hole = Loch am Schluss
 */
type Kind = "dot" | "putt" | "far" | "hole";
type Stop = { el: Element; kind: Kind; scene: HTMLElement | null; from: number; to: number };
type Spot = { x: number; y: number; r: number };

/**
 * Ein einziger Golfball fliegt durch die ganze Startseite: Er löst sich vom Globus, landet auf dem Punkt
 * jedes Titels, rollt auf dem Grün mit und fällt am Schluss ins Loch. Die rote Linie ist der Shot-Tracer.
 * Liegt der Ball, wird sein Bild in den Titel kopiert: So klebt er fest am Text und es rechnet nichts mehr.
 */
export function JourneyBall() {
  const ballRef = useRef<HTMLCanvasElement>(null);
  const lineRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!window.matchMedia(LIVE_QUERY).matches) return;
    const canvas = ballRef.current!;
    const line = lineRef.current!;
    const main = canvas.closest("main")!;
    const ctx = line.getContext("2d")!;
    const touch = window.matchMedia("(pointer: coarse)").matches;

    let ball: BallRenderer | null = null;
    let dead = false;
    let raf = 0;
    let last = 0;
    let cur = -1;
    let stops: Stop[] = [];
    let landed: Stop | null = null;
    let w = 1;
    let h = 1;
    let half = 1;
    let dpr = 1;

    const measure = () => {
      w = line.clientWidth;
      h = line.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      // Leinwand nur so gross wie der Ball in der Nähe
      half = Math.ceil(Math.min(w, h) * 0.24);
      canvas.style.width = canvas.style.height = `${half * 2}px`;
      ball?.resize(half * 2, half * 2, dpr);
      line.width = Math.round(w * dpr);
      line.height = Math.round(h * dpr);

      const y = window.scrollY;
      const end = document.documentElement.scrollHeight - window.innerHeight;
      stops = [...main.querySelectorAll("[data-ball-stop]")]
        .filter((el) => {
          const b = el.getBoundingClientRect();
          if (!b.width) return false;
          // Das Tor zeigt den Titel auf beiden Flügeln: Es zählt der Flügel, auf dem der Punkt zu sehen ist
          const leaf = el.closest<HTMLElement>('[data-part="leaf"]');
          if (!leaf) return true;
          const x = (el as HTMLElement).offsetLeft + b.width / 2 + (leaf.firstElementChild as HTMLElement).offsetLeft + (el.closest(".sc-title") as HTMLElement).offsetLeft;
          return x >= 0 && x < leaf.offsetWidth;
        })
        .map((el) => {
          const kind = el.getAttribute("data-ball-stop") as Kind;
          const at = el.getAttribute("data-ball-at");
          const scene = el.closest<HTMLElement>("[data-ball-scene], .sc");
          let from: number;
          let to: number;
          if (at && scene) {
            const box = scene.getBoundingClientRect();
            const [a, b] = at.split(",").map(Number);
            from = box.top + y + a * (box.height - h);
            to = box.top + y + b * (box.height - h);
          } else {
            const box = (el.closest("svg") ?? el).getBoundingClientRect();
            const mid = box.top + y + box.height / 2;
            from = mid - h * (kind === "putt" ? 0.62 : 0.7);
            to = kind === "hole" ? Infinity : mid - h * (kind === "putt" ? 0.22 : 0.26);
          }
          return { el, kind, scene, from: Math.min(from, end - 4), to };
        })
        .sort((a, b) => a.from - b.from);
      // Zwischen zwei Halten bleibt auch auf sehr kurzen Bildschirmen Platz für den Flug
      let before = -1;
      for (const s of stops) {
        s.from = Math.max(s.from, before + h * 0.25);
        s.to = before = Math.max(s.to, s.from + 1);
      }
      if (landed) lift();
      schedule();
    };

    const spot = (s: Stop): Spot => {
      const b = s.el.getBoundingClientRect();
      const x = b.left + b.width / 2;
      if (s.kind === "far") return { x, y: b.top, r: 1 };
      if (s.kind === "hole") return { x, y: b.top + b.height / 2, r: b.width * 0.3 };
      return { x, y: b.top + b.height / 2, r: b.width / 2 };
    };

    const lift = () => {
      landed?.el.removeAttribute("data-here");
      landed = null;
    };

    const land = (s: Stop) => {
      if (landed === s) return;
      lift();
      landed = s;
      canvas.style.visibility = line.style.visibility = "hidden";
      if (s.kind === "dot") {
        const own = s.el as HTMLCanvasElement;
        const r = Math.min(half - 2, own.offsetWidth / 2);
        const px = Math.round(r * 2 * dpr);
        ball!.draw({ x: half, y: half, r, m: LOGO, map: 0, logo: 1, logoM: LOGO, stops: [] });
        own.width = own.height = px;
        const at = Math.round((half - r) * dpr);
        own.getContext("2d")!.drawImage(canvas, at, at, px, px, 0, 0, px, px);
      }
      s.el.setAttribute("data-here", "true");
    };

    const frame = (now: number) => {
      raf = 0;
      if (dead || !ball || stops.length < 2) return;
      const dt = Math.min(64, now - last || 16);
      last = now;
      const to = window.scrollY;
      // Bei grossen Sprüngen (Menü, Anker) nicht durch alle Halte jagen
      if (cur < 0 || Math.abs(to - cur) > h * 2.5) cur = to;
      cur += (to - cur) * (1 - Math.exp(-dt / (touch ? 55 : 85)));
      if (Math.abs(to - cur) < 0.4) cur = to;
      if (cur !== to) schedule();

      let i = stops.findIndex((s) => cur < s.from);
      if (i === 0) i = 1;
      if (i < 0) i = stops.length;
      const a = stops[i - 1];
      if (cur <= a.to || i === stops.length) return land(a);

      const b = stops[i];
      lift();
      const t = clamp((cur - a.to) / (b.from - a.to));
      const p = spot(a);
      const q = spot(b);
      const hop = a.scene !== null && a.scene === b.scene && b.kind !== "far";
      const side = i % 2 ? 0.86 : 0.7;
      const top = { x: hop ? mix(p.x, q.x, 0.5) + w * 0.14 : w * side, y: hop ? Math.min(p.y, q.y) - h * 0.4 : h * 0.02 };
      const near = hop ? Math.max(p.r, q.r) * 1.25 : Math.min(w, h) * 0.17;
      const inHole = b.kind === "hole";
      const until = inHole ? 0.86 : 0.84;

      const path = (v: number): Spot => {
        const u = easeSoft(clamp(v / until));
        const o = 1 - u;
        const swell = Math.pow(Math.sin(Math.PI * u), 1.25);
        const lr = mix(Math.log(p.r), Math.log(q.r), u);
        const r = Math.exp(mix(lr, Math.max(lr, Math.log(near)), swell));
        let y = o * o * p.y + 2 * o * u * top.y + u * u * q.y;
        const rest = clamp((v - until) / (1 - until));
        // Zwei kleine Hüpfer beim Landen
        if (rest > 0 && !inHole) y -= Math.abs(Math.sin(rest * Math.PI * 2)) * (1 - rest) * Math.min(q.r * 2.4, h * 0.07);
        return { x: o * o * p.x + 2 * o * u * top.x + u * u * q.x, y, r };
      };

      const s = path(t);
      let cut = 0;
      if (inHole) {
        // Der Ball liegt über dem Rand und sinkt dann hinter die vordere Kante
        const drop = easeInOut(clamp((t - until) / (1 - until)));
        s.y += mix(-s.r * 0.8, s.r * 1.5, drop) * smooth(until - 0.12, until, t);
        cut = clamp(s.y + s.r - (q.y + q.r * 0.28), 0, s.r * 2) * smooth(until - 0.02, until, t);
      }
      const r = Math.min(half - 2, s.r);
      const turn = easeInOut(clamp(t / until));
      const m = lookAt(14 + Math.sin(turn * Math.PI) * 46, -152 + turn * 720 * (i % 2 ? 1 : -1), Math.sin(turn * Math.PI) * 0.8);
      ball.draw({ x: half, y: half, r, m, map: 0, logo: 1, logoM: LOGO, stops: [] });
      canvas.style.transform = `translate3d(${(s.x - half).toFixed(1)}px,${(s.y - half).toFixed(1)}px,0)`;
      canvas.style.clipPath = cut > 0 ? `inset(0 0 ${(half - r + cut).toFixed(1)}px 0)` : "";
      const seen = smooth(0, 0.08, a.kind === "far" ? t : 1) * smooth(0, 0.08, b.kind === "far" ? 1 - t : 1);
      canvas.style.opacity = seen.toFixed(3);
      canvas.style.visibility = line.style.visibility = "visible";

      // Shot-Tracer: rote Spur vom Abschlag bis zum Ball, holt ihn bei der Landung ein
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, line.width, line.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const tail = Math.pow(clamp(t / until), 2.1) * until;
      const head = Math.min(t, until);
      const n = 40;
      if (head - tail > 0.004) {
        const left: [number, number][] = [];
        const right: [number, number][] = [];
        let old = path(tail);
        for (let k = 1; k <= n; k++) {
          const c = path(mix(tail, head, k / n));
          const dx = c.x - old.x;
          const dy = c.y - old.y;
          const len = Math.hypot(dx, dy) || 1;
          const wide = Math.min(c.r * 0.24, 8) * Math.pow(k / n, 1.2);
          left.push([c.x - (dy / len) * wide, c.y + (dx / len) * wide]);
          right.push([c.x + (dy / len) * wide, c.y - (dx / len) * wide]);
          old = c;
        }
        ctx.beginPath();
        [...left, ...right.reverse()].forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.globalAlpha = seen;
        ctx.fillStyle = "#d71920";
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    };
    const schedule = () => {
      if (!raf && !dead) raf = requestAnimationFrame(frame);
    };

    const ro = new ResizeObserver(measure);
    window.addEventListener("scroll", schedule, { passive: true });
    Promise.all([createBallRenderer(canvas, null, "/brand-assets/logos/mauro-gilardi-golf-logo.svg"), document.fonts?.ready])
      .then(([made]) => {
        if (dead || !made) return made?.destroy();
        ball = made;
        main.dataset.journey = "true";
        ro.observe(main);
        ro.observe(line);
        measure();
      })
      .catch(() => {
        /* Die normalen Punkte bleiben stehen */
      });

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", schedule);
      lift();
      delete main.dataset.journey;
      ball?.destroy();
    };
  }, []);

  return (
    <div className="mg-journey" aria-hidden="true">
      <canvas ref={lineRef} className="mg-journey__line" />
      <canvas ref={ballRef} className="mg-journey__ball" />
    </div>
  );
}

/** Zügig weg, weich landen */
function easeSoft(t: number) {
  return t * t * (3 - 2 * t);
}
