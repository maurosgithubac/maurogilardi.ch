"use client";

import { useEffect, useRef } from "react";
import type { SeasonId } from "@/content/seasons";
import { startSky, type SkyKind } from "./sky";
import { useSeason } from "./use-season";
import "@/styles/season.css";

const SKY: Partial<Record<SeasonId, SkyKind>> = {
  advent: "flurry",
  weihnachten: "snow",
  neujahr: "fireworks",
  bundesfeier: "fireworks",
  fasnacht: "confetti",
  fruehling: "petals",
  herbst: "leaves",
};

/** Hinter dem Ball: Himmel, dazu Faden (Weihnachtskugel) oder Ohren und Hörner am Golfball */
export function SeasonBackdrop() {
  const id = useSeason()?.id;
  const sky = id && SKY[id];
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!sky || !ref.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return startSky(ref.current, sky);
  }, [sky]);

  if (!id) return null;
  return (
    <div className="season-back" aria-hidden="true">
      {sky && <canvas key={sky} ref={ref} className="season-sky" />}
      <div className="season-on-ball">
        {id === "weihnachten" && (
          <span className="season-thread">
            <i />
          </span>
        )}
        {id === "ostern" && (
          <svg className="season-ears" viewBox="-100 -190 200 200">
            <g className="season-ear">
              <path d="M-14 0C-62-40-74-140-46-182C-10-160 10-70 8 0Z" fill="#fff" />
              <path d="M-18-22C-46-58-54-122-42-152C-20-128-8-72-8-22Z" fill="#d71920" />
            </g>
            <g className="season-ear season-ear--right">
              <path d="M14 0C62-40 74-140 46-182C10-160-10-70-8 0Z" fill="#fff" />
              <path d="M18-22C46-58 54-122 42-152C20-128 8-72 8-22Z" fill="#d71920" />
            </g>
          </svg>
        )}
        {id === "halloween" && (
          <svg className="season-horns" viewBox="-100 -100 200 100">
            <path d="M-62-4C-92-30-92-66-70-96C-68-66-48-44-20-30Z" fill="#d71920" />
            <path d="M62-4C92-30 92-66 70-96C68-66 48-44 20-30Z" fill="#d71920" />
          </svg>
        )}
      </div>
    </div>
  );
}

/** Vor dem Ball: Sonnenbrille oder Schnauz */
export function SeasonFront() {
  const id = useSeason()?.id;
  if (id !== "sommer" && id !== "vatertag") return null;
  return (
    <div className="season-on-ball" aria-hidden="true">
      {id === "sommer" ? (
        <svg className="season-face" viewBox="-100 -100 200 200">
          <path d="M-97-30L-78-32H78L97-30V-18L82-16C82 18 66 32 44 32C20 32 10 12 8-10C4-16-4-16-8-10C-10 12-20 32-44 32C-66 32-82 18-82-16L-97-18Z" fill="#0b0b0b" />
          <path d="M-68-18L-50-18L-62 12C-68 4-70-6-68-18ZM24-18L42-18L28 14C22 6 22-6 24-18Z" fill="#d71920" />
        </svg>
      ) : (
        <svg className="season-face" viewBox="-100 -100 200 200">
          <path d="M0 22C-14 6-38 8-48 26C-56 40-72 40-82 26C-82 54-52 66-28 56C-14 50-4 42 0 36C4 42 14 50 28 56C52 66 82 54 82 26C72 40 56 40 48 26C38 8 14 6 0 22Z" fill="#0b0b0b" />
        </svg>
      )}
    </div>
  );
}

/** Steht auf den Buchstaben von «Mauro»: vier Kerzen auf a, u, r, o oder etwas auf dem o */
export function SeasonOnTitle() {
  const season = useSeason();
  switch (season?.id) {
    case "advent":
      return [1, 2, 3, 4].map((n) => (
        <span key={n} className="season-candle" data-n={n} data-lit={n <= season.candles || undefined} aria-hidden="true" />
      ));
    case "samichlaus":
      return (
        <svg className="season-top season-hat" viewBox="0 0 120 90" aria-hidden="true">
          <path d="M14 70C20 30 50 4 78 8C98 11 108 30 107 50C98 36 90 34 86 36C94 48 97 60 97 70Z" fill="#d71920" />
          <rect x="6" y="66" width="98" height="19" rx="9.5" fill="#fff" />
          <circle cx="107" cy="54" r="10.5" fill="#fff" />
        </svg>
      );
    case "dreikoenig":
      return (
        <svg className="season-top season-crown" viewBox="0 0 120 84" aria-hidden="true">
          <path d="M10 78L4 22L34 48L60 8L86 48L116 22L110 78Z" fill="#d71920" />
          <circle cx="4" cy="17" r="6" fill="#fff" />
          <circle cx="60" cy="7" r="7" fill="#fff" />
          <circle cx="116" cy="17" r="6" fill="#fff" />
        </svg>
      );
    case "valentin":
      return (
        <svg className="season-top season-heart" viewBox="0 0 100 92" aria-hidden="true">
          <path d="M50 90C18 64 4 48 4 28C4 12 16 3 28 3C38 3 46 9 50 18C54 9 62 3 72 3C84 3 96 12 96 28C96 48 82 64 50 90Z" fill="#d71920" />
        </svg>
      );
    case "chalandamarz":
      return (
        <svg className="season-top season-bell" viewBox="0 0 100 130" aria-hidden="true">
          <path d="M34 34V16C34 4 66 4 66 16V34" fill="none" stroke="#d71920" strokeWidth="11" />
          <circle cx="50" cy="118" r="10" fill="#d71920" />
          <path d="M22 34H78C80 66 86 88 96 110H4C14 88 20 66 22 34Z" fill="#fff" />
          <path d="M13 90H87L91 99H9Z" fill="#d71920" />
        </svg>
      );
    case "muttertag":
      return (
        <svg className="season-top season-flower" viewBox="0 0 100 170" aria-hidden="true">
          <path d="M50 170V70" stroke="#fff" strokeWidth="6" />
          <path d="M50 150C28 146 14 126 14 102C36 108 50 124 50 150ZM50 160C70 154 84 138 86 116C66 120 50 136 50 160Z" fill="#fff" />
          <path d="M50 78C24 78 14 58 18 14L35 32L50 4L65 32L82 14C86 58 76 78 50 78Z" fill="#d71920" />
        </svg>
      );
    case "raebeliechtli":
      return (
        <svg className="season-top season-lantern" viewBox="0 0 130 170" aria-hidden="true">
          <path d="M6 170L84 12" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
          <g className="season-lantern__light">
            <path d="M84 12V48M84 48L62 66M84 48L106 66" stroke="#fff" strokeWidth="2.5" fill="none" />
            <path d="M52 66H116C122 98 106 118 84 134C62 118 46 98 52 66Z" fill="#d71920" />
            <path d="M84 74L89 87L103 88L92 97L96 111L84 103L72 111L76 97L65 88L79 87Z" fill="#fff" />
          </g>
        </svg>
      );
    case "bundesfeier":
      return (
        <svg className="season-top season-flag" viewBox="0 0 90 140" aria-hidden="true">
          <path d="M8 140V4" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          <g className="season-flag__cloth">
            <rect x="10" y="6" width="70" height="70" fill="#d71920" />
            <path d="M38 19H52V34H67V48H52V63H38V48H23V34H38Z" fill="#fff" />
          </g>
        </svg>
      );
    default:
      return null;
  }
}

export function SeasonGreeting() {
  const season = useSeason();
  return season && <p className="season-greeting">{season.greeting}</p>;
}
