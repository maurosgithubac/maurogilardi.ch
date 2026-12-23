import { apply, type Mat3, type Vec3 } from "./ball-renderer";

/** Rechenhilfen und Reiselinie für den Golfball-Globus (Startseite und Kalender). */

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function angleBetween(a: Vec3, b: Vec3): number {
  return Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
}

/** Punkt auf dem Grosskreis zwischen a und b */
export function slerp(a: Vec3, b: Vec3, t: number): Vec3 {
  const w = angleBetween(a, b);
  if (w < 1e-4) return a;
  const s = Math.sin(w);
  const p = Math.sin((1 - t) * w) / s;
  const q = Math.sin(t * w) / s;
  return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q];
}

/** Zeichnet die laufende Etappe als Bogen, die letzte verblasst. Am Ziel steht ein Ring. */
export function drawRoute(ctx: CanvasRenderingContext2D, dpr: number, dirs: Vec3[], m: Mat3, x: number, y: number, r: number, pos: number, alpha: number) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  if (alpha <= 0.01) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let i = Math.max(0, Math.floor(pos) - 2); i < dirs.length - 1; i++) {
    const t = clamp(pos - i);
    if (t <= 0) break;
    const fade = 1 - clamp(pos - i - 1);
    if (fade <= 0.01) continue;
    const a = dirs[i];
    const b = dirs[i + 1];
    const lift = 0.02 + angleBetween(a, b) * 0.22;
    const steps = 64;
    ctx.beginPath();
    let pen = false;
    for (let s = 0; s <= steps; s++) {
      const k = (s / steps) * t;
      const v = slerp(a, b, k);
      const up = 1 + Math.sin(Math.PI * k) * lift;
      const e = apply(m, [v[0] * up, v[1] * up, v[2] * up]);
      if (e[2] < 0 && Math.hypot(e[0], e[1]) < 1) {
        pen = false;
        continue;
      }
      if (pen) ctx.lineTo(x + e[0] * r, y - e[1] * r);
      else ctx.moveTo(x + e[0] * r, y - e[1] * r);
      pen = true;
    }
    ctx.strokeStyle = `rgba(215,25,32,${(alpha * fade).toFixed(3)})`;
    ctx.lineWidth = Math.max(2, r * 0.0075);
    ctx.stroke();
  }
  const near = Math.min(dirs.length - 1, Math.max(0, Math.round(pos)));
  const settle = 1 - clamp(Math.abs(pos - near) * 5);
  const e = apply(m, dirs[near]);
  if (e[2] > 0 && settle > 0) {
    ctx.beginPath();
    ctx.arc(x + e[0] * r, y - e[1] * r, r * mix(0.11, 0.055, settle), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(215,25,32,${(alpha * settle).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.5, r * 0.006);
    ctx.stroke();
  }
}

/** Handy im Hochformat: Termine werden gewischt statt gescrollt. Gleiche Grenze wie im CSS. */
export const SWIPE_QUERY = "(max-width: 899px) and (orientation: portrait)";

/** Position in einer Wischreihe, in Karten (0 = erste Karte ganz links) */
export function swipePosition(track: HTMLElement): number {
  const a = track.children[0] as HTMLElement | undefined;
  const b = track.children[1] as HTMLElement | undefined;
  if (!a || !b) return 0;
  return clamp(track.scrollLeft / (b.offsetLeft - a.offsetLeft), 0, track.children.length - 1);
}

/**
 * Passt die Auflösung an, wenn die Grafik nicht nachkommt. Bringt die tiefere Auflösung nichts
 * (Stromsparmodus zeigt immer nur 30 Bilder pro Sekunde), geht es zurück auf scharf.
 */
export function createPacer(start: number) {
  let quality = start;
  let previous = start;
  let before = 0;
  let average = 16;
  let slow = 0;
  let sum = 0;
  let n = 0;
  let locked = false;
  return {
    get quality() {
      return quality;
    },
    /** true = Auflösung hat geändert */
    tick(dt: number): boolean {
      if (locked) return false;
      average += (dt - average) * 0.1;
      if (before) {
        sum += dt;
        if (++n < 24) return false;
        const now = sum / n;
        const helped = now < before * 0.85;
        before = sum = n = slow = 0;
        if (helped) return false;
        quality = previous;
        locked = true;
        return true;
      }
      slow = dt > 26 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow <= 12 || quality <= 0.8) return false;
      previous = quality;
      before = average;
      quality = Math.max(0.75, quality * 0.72);
      return true;
    },
  };
}
