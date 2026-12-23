/** Geometrie des Grüns: Puttlinie und Höhenlinien. Reine Funktionen, laufen auch auf dem Server. */

export type Pt = { x: number; y: number };
export type GreenShape = {
  id: "wide" | "tall";
  w: number;
  h: number;
  /** Kubische Bézierkurven, aneinandergehängt: Start, dann je drei Punkte */
  curve: Pt[];
  /** Kuppen für die Höhenlinien */
  humps: { x: number; y: number; rx: number; ry: number; rot: number; rings: number; seed: number }[];
};

const p = (x: number, y: number): Pt => ({ x, y });

export const GREEN_WIDE: GreenShape = {
  id: "wide",
  w: 1440,
  h: 560,
  curve: [p(110, 430), p(330, 500), p(520, 330), p(700, 236), p(900, 132), p(1120, 150), p(1270, 288)],
  humps: [
    { x: 610, y: 520, rx: 60, ry: 34, rot: -0.35, rings: 12, seed: 1.3 },
    { x: 980, y: 20, rx: 74, ry: 30, rot: 0.22, rings: 10, seed: 4.1 },
  ],
};

export const GREEN_TALL: GreenShape = {
  id: "tall",
  w: 390,
  h: 520,
  curve: [p(52, 470), p(210, 480), p(330, 420), p(296, 322), p(260, 230), p(130, 270), p(186, 156)],
  humps: [
    { x: 60, y: 330, rx: 30, ry: 40, rot: 0.3, rings: 9, seed: 2.2 },
    { x: 370, y: 150, rx: 34, ry: 26, rot: -0.5, rings: 9, seed: 5.4 },
  ],
};

function bez(a: Pt, b: Pt, c: Pt, d: Pt, t: number): Pt {
  const u = 1 - t;
  const f = (k: "x" | "y") => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k];
  return p(f("x"), f("y"));
}

/** Kurve in gleich lange Schritte zerlegen */
export function sampleCurve(shape: GreenShape, steps = 400): Pt[] {
  const raw: Pt[] = [];
  for (let i = 0; i + 3 < shape.curve.length; i += 3) {
    const [a, b, c, d] = shape.curve.slice(i, i + 4);
    for (let k = i === 0 ? 0 : 1; k <= 200; k++) raw.push(bez(a, b, c, d, k / 200));
  }
  const len = [0];
  for (let i = 1; i < raw.length; i++) len.push(len[i - 1] + Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y));
  const total = len[len.length - 1];
  const out: Pt[] = [];
  let j = 1;
  for (let s = 0; s <= steps; s++) {
    const want = (s / steps) * total;
    while (j < raw.length - 1 && len[j] < want) j++;
    const t = (want - len[j - 1]) / (len[j] - len[j - 1] || 1);
    out.push(p(raw[j - 1].x + (raw[j].x - raw[j - 1].x) * t, raw[j - 1].y + (raw[j].y - raw[j - 1].y) * t));
  }
  return out;
}

export function at(points: Pt[], t: number): Pt {
  const f = Math.min(1, Math.max(0, t)) * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(f));
  const k = f - i;
  return p(points[i].x + (points[i + 1].x - points[i].x) * k, points[i].y + (points[i + 1].y - points[i].y) * k);
}

export function curvePath(shape: GreenShape): string {
  const [s, ...rest] = shape.curve;
  let d = `M${s.x} ${s.y}`;
  for (let i = 0; i < rest.length; i += 3) d += `C${rest.slice(i, i + 3).map((q) => `${q.x} ${q.y}`).join(" ")}`;
  return d;
}

/** Höhenlinien wie im Grünbuch eines Caddies */
export function contourPaths(shape: GreenShape): string[] {
  const n = 40;
  const r1 = (v: number) => v.toFixed(1);
  return shape.humps.flatMap((h) =>
    Array.from({ length: h.rings }, (_, k) => {
      const g = 1 + k * (0.82 + k * 0.05);
      const pts = Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        const r = g * (1 + 0.13 * Math.sin(2 * a + h.seed + k * 0.16) + 0.07 * Math.sin(3 * a - h.seed * 2 + k * 0.1));
        const x = Math.cos(a) * h.rx * r;
        const y = Math.sin(a) * h.ry * r;
        return p(h.x + x * Math.cos(h.rot) - y * Math.sin(h.rot), h.y + x * Math.sin(h.rot) + y * Math.cos(h.rot));
      });
      // Geschlossener Catmull-Rom-Spline als Bézier
      const q = (i: number) => pts[(i + n) % n];
      let d = `M${r1(pts[0].x)} ${r1(pts[0].y)}`;
      for (let i = 0; i < n; i++) {
        const [a, b, c, e] = [q(i - 1), q(i), q(i + 1), q(i + 2)];
        d += `C${r1(b.x + (c.x - a.x) / 6)} ${r1(b.y + (c.y - a.y) / 6)} ${r1(c.x - (e.x - b.x) / 6)} ${r1(c.y - (e.y - b.y) / 6)} ${r1(c.x)} ${r1(c.y)}`;
      }
      return `${d}Z`;
    }),
  );
}
