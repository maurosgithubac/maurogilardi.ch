import { clamp, easeInOut, mix, smooth } from "@/components/ball/route";

/**
 * 3D-Szenen, die am Scrollen hängen. Jede Szene besteht aus normalem HTML und bekommt hier nur Transforms.
 * Alle Teile liegen in der Mitte der Bühne und tragen ihre Perspektive selbst, das läuft in jedem Browser gleich.
 */

export type Frame = {
  /** Fortschritt 0 bis 1 */
  p: number;
  /** Bühne in CSS-Pixeln */
  w: number;
  h: number;
  now: number;
  /** Vergangene Zeit seit dem letzten Bild in ms */
  dt: number;
};

export type Effect = {
  /** pin = Bühne bleibt stehen, pass = Element läuft durchs Bild */
  mode: "pin" | "pass";
  /** Bewegt sich auch ohne Scrollen */
  loop?: boolean;
  setup: (root: HTMLElement) => { draw: (f: Frame) => void; measure?: () => void; destroy?: () => void };
};

const all = (root: HTMLElement, part: string) => [...root.querySelectorAll<HTMLElement>(`[data-part="${part}"]`)];
const one = (root: HTMLElement, part: string) => root.querySelector<HTMLElement>(`[data-part="${part}"]`);

/** Zwischen zwei Halten zügig drehen, an jedem Halt kurz ruhig stehen */
function steps(p: number, count: number, hold = 0.42): number {
  const x = clamp(p) * (count - 1);
  const i = Math.min(count - 2, Math.floor(x));
  if (count < 2) return 0;
  return i + easeInOut(clamp((x - i - hold / 2) / (1 - hold)));
}

function show(el: HTMLElement, opacity: number) {
  el.style.opacity = opacity.toFixed(3);
  el.style.pointerEvents = opacity > 0.6 ? "" : "none";
}

/** Würfel: Jede Seite ist ein Inhalt. data-axis="x" rollt nach oben, "y" dreht zur Seite. */
const cube: Effect = {
  mode: "pin",
  setup(root) {
    const faces = all(root, "face");
    const y = root.dataset.axis === "y";
    let size = 1;
    return {
      measure() {
        size = y ? faces[0].offsetWidth : faces[0].offsetHeight;
      },
      draw({ p, w, h }) {
        const pos = steps(p, faces.length);
        const k = pos % 1;
        const away = Math.sin(Math.PI * k) * size * 0.42;
        const depth = Math.max(w, h) * 1.4;
        faces.forEach((el, i) => {
          const d = i - pos;
          const on = Math.abs(d) < 0.999;
          el.style.visibility = on ? "visible" : "hidden";
          if (!on) return;
          const turn = d * 90;
          el.style.transform = `perspective(${depth}px) translateZ(${-size / 2 - away}px) ${y ? `rotateY(${turn}deg)` : `rotateX(${-turn}deg)`} translateZ(${size / 2}px)`;
          el.style.setProperty("--shade", (Math.abs(d) * 0.75).toFixed(3));
        });
      },
    };
  },
};

/** Karussell: freigestellte Schläger stehen im Kreis, der vorderste gehört zum Text. */
const ring: Effect = {
  mode: "pin",
  setup(root) {
    const items = all(root, "item");
    const texts = all(root, "text");
    const bar = one(root, "bar");
    const n = items.length;
    return {
      draw({ p, w, h }) {
        const pos = steps(p, n, 0.3);
        const wide = w > h;
        const rx = wide ? Math.min(w * 0.36, h * 0.95) : w * 0.78;
        const deep = wide ? h * 1.1 : h * 0.62;
        items.forEach((el, i) => {
          const a = ((i - pos) / n) * Math.PI * 2;
          const c = Math.cos(a);
          const front = (c + 1) / 2;
          const swing = Math.sin(a);
          el.style.transform = `perspective(${deep * 1.7}px) translate3d(${swing * rx}px,${(1 - front) * -h * 0.13}px,${(c - 1) * deep}px) rotateY(${swing * -52}deg) rotateZ(${swing * 26}deg)`;
          el.style.opacity = smooth(0.12, 0.86, front).toFixed(3);
          el.style.zIndex = String(Math.round(front * 100));
        });
        texts.forEach((el, i) => {
          const d = i - pos;
          show(el, clamp(1 - Math.abs(d) * 2.6));
          el.style.transform = `perspective(900px) translateY(${d * 46}px) rotateX(${d * -50}deg)`;
        });
        if (bar) bar.style.transform = `scaleX(${pos / (n - 1)})`;
      },
    };
  },
};

/** Flug durch eine Reihe von Fotos. In der Mitte bleibt Platz für den Titel. */
const tunnel: Effect = {
  mode: "pin",
  setup(root) {
    const items = all(root, "item");
    const title = one(root, "title");
    const n = items.length;
    return {
      draw({ p, w, h }) {
        const wide = w > h;
        const lens = wide ? 1000 : 760;
        const gap = 620;
        const travel = p * (n * gap + lens * 0.4) - gap * 0.9;
        items.forEach((el, i) => {
          const z = travel - i * gap;
          const on = z < lens * 0.93 && z > -gap * 5.4;
          el.style.visibility = on ? "visible" : "hidden";
          if (!on) return;
          // Abwechselnd links und rechts, leicht versetzt in der Höhe
          const side = i % 2 ? 1 : -1;
          const x = side * w * (wide ? 0.31 : 0.33);
          const y = [-0.2, 0.17, 0.24, -0.25, 0.02, -0.04][i % 6] * h * (wide ? 1 : 1.2);
          el.style.transform = `perspective(${lens}px) translate3d(${x}px,${y}px,${z}px) rotateY(${side * -24}deg)`;
          el.style.opacity = (smooth(-gap * 5.4, -gap * 2, z) * (1 - smooth(lens * 0.6, lens * 0.92, z))).toFixed(3);
          el.style.zIndex = String(n - i);
        });
        if (title) title.style.transform = `perspective(${lens}px) translateZ(${mix(-260, 0, p)}px)`;
      },
    };
  },
};

/** Zwei Torflügel mit einem Foto gehen auf, dahinter steht der Inhalt. */
const doors: Effect = {
  mode: "pin",
  setup(root) {
    const leaves = all(root, "leaf");
    const behind = one(root, "behind");
    return {
      draw({ p, w }) {
        const open = easeInOut(clamp((p - 0.12) / 0.74));
        leaves.forEach((el, i) => {
          const side = i ? 1 : -1;
          el.style.transform = `perspective(${Math.max(1100, w * 1.1)}px) rotateY(${side * open * 112}deg)`;
          el.style.visibility = open > 0.985 ? "hidden" : "visible";
          el.style.setProperty("--shade", (open * 0.8).toFixed(3));
        });
        if (behind) {
          behind.style.transform = `perspective(1200px) translateZ(${mix(-520, 0, open)}px)`;
          behind.style.opacity = smooth(0.06, 0.5, open).toFixed(3);
          behind.style.pointerEvents = open > 0.7 ? "" : "none";
        }
      },
    };
  },
};

/** Ein liegendes Foto richtet sich auf und füllt am Schluss das ganze Bild. */
const rise: Effect = {
  mode: "pin",
  setup(root) {
    const plane = one(root, "plane")!;
    const text = one(root, "text");
    return {
      draw({ p, w, h }) {
        const up = easeInOut(clamp(p / 0.82));
        const s = mix(w > h ? 0.5 : 0.78, 1, up);
        plane.style.transform = `perspective(${h * 1.5}px) translate3d(0,${mix(h * 0.17, 0, up)}px,0) rotateX(${mix(66, 0, up)}deg) scale(${s})`;
        if (text) text.style.transform = `translate3d(0,${mix(-h * (w > h ? 0.36 : 0.44), 0, up)}px,0)`;
      },
    };
  },
};

/** Schlagzeilen laufen auf einer liegenden Seite nach hinten weg. */
const crawl: Effect = {
  mode: "pin",
  setup(root) {
    const sheet = one(root, "sheet")!;
    let height = 0;
    return {
      measure() {
        height = sheet.offsetHeight;
      },
      draw({ p, w, h }) {
        const tilt = w > h ? 46 : 38;
        sheet.style.transform = `perspective(${h * 0.95}px) rotateX(${tilt}deg) translate3d(0,${mix(h * 0.42, -(height - h * 0.4), p)}px,0)`;
      },
    };
  },
};

/** Grosses Rad: Jedes Jahr sitzt auf der Lauffläche und dreht sich nach vorn. */
const wheel: Effect = {
  mode: "pin",
  setup(root) {
    const items = all(root, "item");
    const bar = one(root, "bar");
    const n = items.length;
    return {
      draw({ p, w, h }) {
        const pos = steps(p, n, 0.36);
        const radius = h * (w > h ? 0.74 : 0.86);
        items.forEach((el, i) => {
          const d = i - pos;
          const near = Math.abs(d);
          el.style.visibility = near < 1.7 ? "visible" : "hidden";
          if (near >= 1.7) return;
          el.style.transform = `perspective(${h * 1.35}px) translateZ(${-radius}px) rotateX(${d * -42}deg) translateZ(${radius}px)`;
          show(el, 1 - smooth(0.12, 1.15, near) * 0.94);
          el.style.zIndex = String(10 - Math.round(near * 4));
        });
        if (bar) bar.style.transform = `scaleY(${pos / (n - 1)})`;
      },
    };
  },
};

/** Alle Namen bilden eine Kugel. Beim Weiterscrollen rollt sie sich zur Liste aus. */
const names: Effect = {
  mode: "pin",
  loop: true,
  setup(root) {
    const list = one(root, "list")!;
    const items = [...list.children] as HTMLElement[];
    const n = items.length;
    let home: { x: number; y: number }[] = [];
    let turn = 0;
    let drag: { x: number } | null = null;
    let push = 0;
    const down = (e: PointerEvent) => {
      drag = { x: e.clientX };
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      push = (e.clientX - drag.x) * 0.006;
      turn += push;
      drag.x = e.clientX;
    };
    const up = () => {
      drag = null;
    };
    root.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return {
      measure() {
        const box = list.parentElement!;
        const top = list.offsetTop - (box.clientHeight / 2);
        home = items.map((el) => ({
          x: list.offsetLeft + el.offsetLeft + el.offsetWidth / 2 - box.clientWidth / 2,
          y: top + el.offsetTop + el.offsetHeight / 2,
        }));
      },
      draw({ p, w, h, dt }) {
        if (!drag) {
          turn += dt * 0.00022 + push * (dt / 16);
          push *= Math.exp(-dt / 500);
        }
        const flat = easeInOut(clamp((p - 0.3) / 0.6));
        const r = Math.min(w * (w > h ? 0.4 : 0.33), h * 0.3);
        const spin = turn + p * 2.4;
        items.forEach((el, i) => {
          // Gleichmässig über die Kugel verteilt
          const y = 1 - (2 * i + 1) / n;
          const s = Math.sqrt(1 - y * y);
          const a = i * 2.399963 + spin;
          const x = Math.sin(a) * s;
          const z = Math.cos(a) * s;
          const front = (z + 1) / 2;
          const at = home[i];
          const own = clamp(flat * 1.5 - (i / n) * 0.5);
          el.style.transform = `translate3d(${((x * r - at.x) * (1 - own)).toFixed(1)}px,${((-y * r - at.y) * (1 - own)).toFixed(1)}px,0) scale(${mix(0.5 + front * 0.62, 1, own).toFixed(3)})`;
          el.style.opacity = mix(0.1 + front * front * 0.9, 1, own).toFixed(3);
          el.style.zIndex = String(Math.round(front * 50));
        });
      },
      destroy() {
        root.removeEventListener("pointerdown", down);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
      },
    };
  },
};

/** Karten liegen als Stapel und werden beim Scrollen ausgeteilt. */
const deal: Effect = {
  mode: "pass",
  setup(root) {
    const cards = [...root.children] as HTMLElement[];
    let from: { x: number; y: number }[] = [];
    let swipe = false;
    return {
      measure() {
        // Am Handy ist es eine Wischreihe, dort übernimmt das CSS
        swipe = root.scrollWidth > root.clientWidth + 8;
        const cx = root.offsetWidth / 2;
        const first = cards[0];
        from = cards.map((el) => ({
          x: cx - (el.offsetLeft - (first.offsetParent === root ? 0 : root.offsetLeft) + el.offsetWidth / 2),
          y: first.offsetTop - el.offsetTop,
        }));
      },
      draw({ p }) {
        cards.forEach((el, i) => {
          if (swipe) {
            el.style.transform = "";
            return;
          }
          const t = easeInOut(clamp(p * 1.35 - (i / cards.length) * 0.35));
          const back = 1 - t;
          el.style.transform =
            back < 0.001
              ? ""
              : `perspective(1500px) translate3d(${from[i].x * back}px,${from[i].y * back + back * 60}px,${-back * 180 - i * back * 26}px) rotateX(${back * 42}deg) rotateZ(${(i - (cards.length - 1) / 2) * 7 * back}deg)`;
          el.style.zIndex = String(cards.length - i);
        });
      },
    };
  },
};

/** Text füllt sich Wort für Wort mit Tinte. */
const fill: Effect = {
  mode: "pass",
  setup(root) {
    const words = all(root, "word");
    return {
      draw({ p }) {
        const at = p * (words.length + 5);
        words.forEach((el, i) => {
          el.style.opacity = mix(0.16, 1, clamp((at - i) / 5)).toFixed(3);
        });
      },
    };
  },
};

export const EFFECTS = { cube, ring, tunnel, doors, rise, crawl, wheel, names, deal, fill };
export type EffectName = keyof typeof EFFECTS;
