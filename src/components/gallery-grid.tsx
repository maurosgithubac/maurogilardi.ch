"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { Portal } from "@/components/portal";
import { useFocusTrap, useOverlayLock } from "@/lib/ui/use-overlay";

type Item = { src: string; alt: string };

type Props = {
  items: Item[];
  /** wall = grosse und kleine Bilder im Wechsel, row = Reihe zum Wischen auf dem Handy, sonst Raster */
  layout?: "wall" | "row";
  /** Handy: so viele Bilder zuerst zeigen, der Rest kommt auf Knopfdruck */
  first?: number;
};

/** Galerie mit Vollbild: mit dem Finger wischen, mit den Pfeiltasten blättern, Escape schliesst. */
export function GalleryGrid({ items, layout = "wall", first }: Props) {
  const [start, setStart] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  const folded = first !== undefined && items.length > first && !all;

  return (
    <>
      <ul className={`mg-gallery mg-gallery--${layout}`} data-folded={folded ? "true" : undefined} style={{ ["--mg-first" as string]: first }}>
        {items.map((item, i) => (
          <li key={item.src} className="mg-gallery__item" data-rest={first !== undefined && i >= first ? "true" : undefined}>
            <button type="button" className="mg-gallery__btn" onClick={() => setStart(i)} aria-label={`Bild vergrössern: ${item.alt}`}>
              <span className="mg-gallery__frame">
                <Image
                  src={item.src}
                  alt={item.alt}
                  fill
                  sizes={layout === "row" ? "(max-width: 719px) 66vw, 25vw" : "(max-width: 719px) 100vw, (max-width: 1079px) 50vw, 40vw"}
                  className="mg-cover mg-gallery__img"
                />
              </span>
            </button>
          </li>
        ))}
      </ul>
      {folded ? (
        <button type="button" className="mg-btn mg-btn--ghost mg-btn--lg mg-gallery__more" onClick={() => setAll(true)}>
          Alle {items.length} Bilder
        </button>
      ) : null}
      {start !== null ? <Lightbox items={items} start={start} onClose={() => setStart(null)} /> : null}
    </>
  );
}

function Lightbox({ items, start, onClose }: { items: Item[]; start: number; onClose: () => void }) {
  const [active, setActive] = useState(start);
  const dialogRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useOverlayLock(true);
  useFocusTrap(dialogRef, true, onClose);

  const go = useCallback(
    (to: number, smooth = true) => {
      const track = trackRef.current;
      if (!track) return;
      const i = (to + items.length) % items.length;
      const still = !smooth || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      track.scrollTo({ left: i * track.clientWidth, behavior: still ? "instant" : "smooth" });
    },
    [items.length],
  );

  useEffect(() => {
    go(start, false);
    const track = trackRef.current;
    const onResize = () => setActive((i) => (go(i, false), i));
    window.addEventListener("resize", onResize);
    const onScroll = () => track && setActive(Math.round(track.scrollLeft / track.clientWidth));
    track?.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("resize", onResize);
      track?.removeEventListener("scroll", onScroll);
    };
  }, [go, start]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") go(active + 1);
      if (event.key === "ArrowLeft") go(active - 1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [active, go]);

  return (
    <Portal>
      <div ref={dialogRef} className="mg-page mg-viewer" role="dialog" aria-modal="true" aria-label="Galerie">
        <div ref={trackRef} className="mg-viewer__track">
          {items.map((item, i) => (
            <div key={item.src} className="mg-viewer__slide" onClick={onClose}>
              {Math.abs(i - active) <= 2 ? (
                <Image src={item.src} alt={i === active ? item.alt : ""} fill sizes="100vw" className="mg-viewer__img" loading="eager" />
              ) : null}
            </div>
          ))}
        </div>
        <div className="mg-viewer__bar">
          <button type="button" className="mg-viewer__step" onClick={() => go(active - 1)}>
            Zurück
          </button>
          <p aria-live="polite">
            {active + 1} von {items.length}
          </p>
          <button type="button" className="mg-viewer__step" onClick={() => go(active + 1)}>
            Weiter
          </button>
          <button type="button" className="mg-btn mg-btn--light" onClick={onClose}>
            Schliessen
          </button>
        </div>
      </div>
    </Portal>
  );
}
