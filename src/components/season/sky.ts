/** Schnee, Konfetti, Blüten, Laub und Feuerwerk hinter Ball und Titel. Nur Weiss und Rot. */

export type SkyKind = "snow" | "flurry" | "confetti" | "petals" | "leaves" | "fireworks";

type Bit = { x: number; y: number; z: number; a: number; s: number; red: boolean };
type Burst = { x: number; y: number; r: number; born: number; red: boolean; rays: { a: number; v: number }[] };

const COUNT: Record<SkyKind, number> = { flurry: 26, snow: 70, confetti: 46, petals: 30, leaves: 26, fireworks: 0 };
const RED = "#d71920";
const LIFE = 2100;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function startSky(canvas: HTMLCanvasElement, kind: SkyKind): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  let w = 0;
  let h = 0;
  let raf = 0;
  let last = 0;
  let next = 0;
  let seen = false;
  let bits: Bit[] = [];
  let bursts: Burst[] = [];

  const fill = () => {
    // Am Handy weniger, damit es ruhig bleibt
    const n = Math.round(COUNT[kind] * (w < 700 ? 0.6 : 1));
    bits = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), z: Math.random(), a: rnd(0, 6.3), s: rnd(0.7, 1.3), red: Math.random() < 0.5 }));
  };

  const drawBits = (dt: number) => {
    const unit = Math.min(1.5, Math.max(1, w / 900));
    for (const b of bits) {
      const speed = kind === "confetti" ? 0.075 : 0.045;
      b.y += (speed * (0.5 + b.z) * b.s * dt) / 1000;
      b.a += (dt / 1000) * b.s * (kind === "confetti" ? 2.4 : 0.7);
      if (b.y > 1.03) {
        b.y = -0.03;
        b.x = Math.random();
      }
      const x = b.x * w + Math.sin(b.a) * (8 + b.z * 14);
      const y = b.y * h;
      if (kind === "petals" || kind === "leaves") {
        const size = (kind === "leaves" ? 9 + b.z * 9 : 5 + b.z * 6) * unit;
        ctx.globalAlpha = 0.45 + b.z * 0.55;
        ctx.fillStyle = kind === "leaves" && b.red ? RED : "#fff";
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.sin(b.a) * 1.1 + b.z * 6);
        ctx.scale(1, 0.35 + Math.abs(Math.cos(b.a * 0.9)) * 0.65);
        ctx.beginPath();
        ctx.moveTo(-size, 0);
        ctx.quadraticCurveTo(0, -size * 0.85, size, 0);
        ctx.quadraticCurveTo(0, size * 0.85, -size, 0);
        ctx.fill();
        ctx.restore();
      } else if (kind === "confetti") {
        const size = (4 + b.z * 5) * unit;
        ctx.globalAlpha = 0.55 + b.z * 0.45;
        ctx.fillStyle = b.red ? RED : "#fff";
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(b.a * 0.6);
        // Dreht sich im Fallen um die eigene Achse
        ctx.scale(1, Math.cos(b.a * 1.7));
        ctx.fillRect(-size / 2, -size / 2, size, size);
        ctx.restore();
      } else {
        ctx.globalAlpha = 0.25 + b.z * 0.6;
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(x, y, (0.8 + b.z * 1.9) * unit, 0, 6.3);
        ctx.fill();
      }
    }
  };

  const drawBursts = (now: number) => {
    if (now > next) {
      const count = 26;
      const wide = w >= 900 || w > h;
      bursts.push({
        // Links und rechts von Mauro, nie über dem Gesicht
        x: (Math.random() < 0.72 ? rnd(0.06, wide ? 0.38 : 0.2) : rnd(0.88, 0.96)) * w,
        y: (wide ? rnd(0.14, 0.4) : rnd(0.32, 0.5)) * h,
        r: rnd(0.13, 0.22) * Math.min(w, h),
        born: now,
        red: bursts.length ? !bursts[bursts.length - 1].red : true,
        rays: Array.from({ length: count }, (_, i) => ({ a: (i / count) * Math.PI * 2 + rnd(-0.06, 0.06), v: rnd(0.72, 1) })),
      });
      next = now + rnd(900, 1700);
    }
    bursts = bursts.filter((b) => now - b.born < LIFE);
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(1.4, Math.min(2.4, w / 620));
    for (const b of bursts) {
      const t = (now - b.born) / LIFE;
      const head = 1 - Math.pow(1 - t, 3.4);
      const tail = 1 - Math.pow(1 - Math.max(0, t - 0.09), 3.4);
      const fall = t * t * b.r * 0.42;
      ctx.globalAlpha = Math.min(1, (1 - t) * 1.7);
      ctx.strokeStyle = b.red ? RED : "#fff";
      ctx.beginPath();
      for (const ray of b.rays) {
        const cx = Math.cos(ray.a) * b.r * ray.v;
        const cy = Math.sin(ray.a) * b.r * ray.v;
        ctx.moveTo(b.x + cx * tail, b.y + cy * tail + fall * 0.8);
        ctx.lineTo(b.x + cx * head, b.y + cy * head + fall);
      }
      ctx.stroke();
    }
  };

  const frame = (now: number) => {
    raf = 0;
    // Sobald der Ball das Bild füllt, sieht man den Himmel nicht mehr
    if (!seen || window.scrollY > h * 0.9) return;
    const dt = Math.min(64, now - last || 16);
    last = now;
    ctx.clearRect(0, 0, w, h);
    if (kind === "fireworks") drawBursts(now);
    else drawBits(dt);
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  };
  const wake = () => {
    if (!raf && seen && window.scrollY <= h * 0.9) raf = requestAnimationFrame(frame);
  };

  const ro = new ResizeObserver(() => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (bits.length === 0) fill();
    wake();
  });
  ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    wake();
  });
  io.observe(canvas);
  window.addEventListener("scroll", wake, { passive: true });

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    window.removeEventListener("scroll", wake);
  };
}
