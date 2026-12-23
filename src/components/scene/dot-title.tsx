/**
 * Titel mit Punkt am Schluss. Auf diesem Punkt landet der mitfliegende Golfball (journey-ball.tsx).
 * `at` = Beginn und Ende des Halts in der Szene (0 bis 1), ohne Angabe zählt die Lage im Bild.
 */
export function DotTitle({ text, at }: { text: string; at?: string }) {
  const cut = text.lastIndexOf(" ") + 1;
  return (
    <>
      {text.slice(0, cut)}
      <span className="mg-dot-word">
        {text.slice(cut, -1)}
        <span className="mg-stop">
          <canvas data-ball-stop="dot" data-ball-at={at} aria-hidden="true" />.
        </span>
      </span>
    </>
  );
}

/** Letzter Halt: Statt des Punkts steht ein Loch mit Fahne, der Ball fällt hinein. */
export function HoleTitle({ text }: { text: string }) {
  const cut = text.lastIndexOf(" ") + 1;
  return (
    <>
      {text.slice(0, cut)}
      <span className="mg-dot-word">
        {text.slice(cut, -1)}
        <span className="mg-sr-only">.</span>
        <svg className="mg-hole" viewBox="0 0 100 100" aria-hidden="true">
          <ellipse cx="42" cy="88" rx="38" ry="11.5" fill="#000" stroke="#fff" strokeWidth="2.4" data-ball-stop="hole" />
          <g className="mg-hole__flag">
            <path d="M42 88V4" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
            <path d="M43 4C58-2 74 10 96 5L91 34C72 39 58 27 43 33Z" fill="#d71920" />
          </g>
        </svg>
      </span>
    </>
  );
}
