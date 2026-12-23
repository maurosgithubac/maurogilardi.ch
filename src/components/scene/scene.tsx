"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { clamp } from "@/components/ball/route";
import { EFFECTS, type EffectName } from "@/components/scene/effects";

/** Gleiche Bedingung wie in mg-scenes.css: Sonst bleibt der Inhalt eine normale, lesbare Seite. */
export const LIVE_QUERY = "(scripting: enabled) and (prefers-reduced-motion: no-preference)";

type Props = {
  effect: EffectName;
  children: ReactNode;
  as?: "div" | "section" | "ul" | "ol" | "p";
  className?: string;
  id?: string;
  /** Scrollweg in Bildschirmhöhen, zusätzlich zur Bühne. Handy bekommt `lengthPhone`. */
  length?: number;
  lengthPhone?: number;
  axis?: "x" | "y";
  theme?: "dark";
  labelledBy?: string;
  label?: string;
};

/**
 * Szene, die am Scrollen hängt. Bei `pin` liegt der Inhalt in einer Bühne, die stehen bleibt.
 * Rechnet nur, solange sie sichtbar ist und sich etwas bewegt.
 */
export function Scene({ effect, children, as: Tag = "section", className, id, length = 1.5, lengthPhone, axis, theme, labelledBy, label }: Props) {
  const ref = useRef<HTMLElement>(null);
  const pin = EFFECTS[effect].mode === "pin";

  useEffect(() => {
    const root = ref.current;
    if (!root || !window.matchMedia(LIVE_QUERY).matches) return;
    const { setup, loop } = EFFECTS[effect];
    const stage = pin ? (root.firstElementChild as HTMLElement) : root;
    const fx = setup(root);
    const touch = window.matchMedia("(pointer: coarse)").matches;
    let raf = 0;
    let last = 0;
    let cur = -1;
    let visible = false;
    let size = { w: 1, h: 1 };

    const target = () => {
      const box = root.getBoundingClientRect();
      if (pin) return clamp(-box.top / Math.max(1, box.height - size.h));
      // Vom unteren Bildrand bis die Mitte des Elements gut im Bild steht
      const vh = window.innerHeight;
      return clamp((vh * 0.96 - box.top) / (vh * 0.42 + Math.min(box.height, vh * 0.7) * 0.5));
    };

    const frame = (now: number) => {
      raf = 0;
      if (!visible) return;
      const dt = Math.min(64, now - last || 16);
      last = now;
      const to = target();
      cur = cur < 0 ? to : cur + (to - cur) * (1 - Math.exp(-dt / (touch ? 50 : 95)));
      if (Math.abs(to - cur) < 0.0003) cur = to;
      fx.draw({ p: cur, ...size, now, dt });
      if (loop || cur !== to) schedule();
    };
    const schedule = () => {
      if (!raf && visible) raf = requestAnimationFrame(frame);
    };

    const measure = () => {
      size = { w: stage.clientWidth, h: stage.clientHeight };
      fx.measure?.();
      schedule();
    };
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        last = 0;
        schedule();
      },
      { rootMargin: "20% 0px" },
    );
    io.observe(root);
    window.addEventListener("scroll", schedule, { passive: true });
    measure();
    fx.draw({ p: target(), ...size, now: 0, dt: 16 });
    root.dataset.live = "true";

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("scroll", schedule);
      fx.destroy?.();
    };
  }, [effect, pin]);

  const style = pin ? ({ "--sc-len": 1 + length, "--sc-len-phone": 1 + (lengthPhone ?? length) } as CSSProperties) : undefined;
  return (
    <Tag
      ref={ref as never}
      id={id}
      className={[pin ? "sc" : "", className].filter(Boolean).join(" ") || undefined}
      style={style}
      data-scene={effect}
      data-axis={axis}
      data-theme={theme}
      aria-labelledby={labelledBy}
      aria-label={label}
    >
      {pin ? <div className="sc__stage">{children}</div> : children}
    </Tag>
  );
}
