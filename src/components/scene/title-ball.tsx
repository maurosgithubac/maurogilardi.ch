"use client";

import { useEffect, useRef } from "react";
import { createBallRenderer, lookAt, type BallRenderer } from "@/components/ball/ball-renderer";
import { clamp, easeInOut, mix } from "@/components/ball/route";

const LOGO = lookAt(14, -152);

/**
 * Der Punkt im Seitentitel ist ein Golfball: Er fliegt an der Kamera vorbei, landet als Punkt
 * und rollt beim Scrollen gross aus dem Bild. Ohne WebGL steht dort ein normaler Punkt.
 */
export function TitleBall() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const hero = canvas.parentElement!;
    const dot = hero.querySelector<HTMLElement>(".mg-dot");
    if (!dot || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let ball: BallRenderer | null = null;
    let dead = false;
    let raf = 0;
    let visible = true;
    let born = 0;
    let last = 0;
    let cur = 0;
    let w = 1;
    let h = 1;
    const rest = { x: 0, y: 0, r: 8 };

    const measure = () => {
      const box = hero.getBoundingClientRect();
      const d = dot.getBoundingClientRect();
      w = hero.clientWidth;
      h = hero.clientHeight;
      rest.r = Math.max(6, d.width / 2);
      rest.x = d.left - box.left + d.width / 2;
      // Der Ball steht auf der Schriftlinie
      rest.y = d.bottom - box.top - rest.r;
      ball?.resize(w, h, Math.min(window.devicePixelRatio || 1, 2));
      schedule();
    };

    const frame = (now: number) => {
      raf = 0;
      if (dead || !visible || !ball) return;
      const dt = Math.min(64, now - last || 16);
      last = now;
      const to = clamp(-hero.getBoundingClientRect().top / (h * 0.9));
      cur += (to - cur) * (1 - Math.exp(-dt / 70));
      if (Math.abs(to - cur) < 0.0005) cur = to;

      // Landung: von ganz nah auf den Punkt, mit zwei kleinen Hüpfern
      const t = clamp((now - born) / 1500);
      const fall = easeInOut(clamp(t / 0.62));
      const hop = t > 0.62 ? Math.abs(Math.sin(((t - 0.62) / 0.38) * Math.PI * 2)) * (1 - t) * 2.6 : 0;
      const big = Math.min(w, h) * 0.46;
      let r = Math.exp(mix(Math.log(big), Math.log(rest.r), fall));
      let x = mix(w * 1.02, rest.x, fall);
      let y = mix(h * 0.16, rest.y, fall * fall) - hop * rest.r * 3;

      // Beim Scrollen löst er sich und rollt nach vorn
      const go = easeInOut(clamp((cur - 0.04) / 0.8));
      r = mix(r, Math.min(w, h) * (w > h ? 0.3 : 0.22), go);
      x = mix(x, w * 0.8, go);
      y = mix(y, h * 0.8, go) - Math.sin(go * Math.PI) * h * 0.16;

      const spin = (1 - fall) * -420 + go * 330;
      const m = lookAt(14 + (1 - fall) * 50 - go * 24, -152 + spin, (1 - fall) * 0.9 - go * 0.5);
      ball.draw({ x, y, r, m, map: 0, logo: 1, logoM: LOGO, stops: [] });
      if (t < 1 || cur !== to) schedule();
    };
    const schedule = () => {
      if (!raf && !dead && visible) raf = requestAnimationFrame(frame);
    };

    const ro = new ResizeObserver(measure);
    ro.observe(hero);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      schedule();
    });
    io.observe(hero);
    window.addEventListener("scroll", schedule, { passive: true });
    Promise.all([createBallRenderer(canvas, null, "/brand-assets/logos/mauro-gilardi-golf-logo.svg"), document.fonts?.ready])
      .then(([made]) => {
        if (dead || !made) return made?.destroy();
        ball = made;
        born = performance.now();
        measure();
        hero.dataset.ball = "true";
      })
      .catch(() => {
        /* Der normale Punkt bleibt stehen */
      });

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("scroll", schedule);
      ball?.destroy();
    };
  }, []);

  return <canvas ref={ref} className="mg-title-ball" aria-hidden="true" />;
}
