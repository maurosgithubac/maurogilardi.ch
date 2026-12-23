import { Scene } from "@/components/scene/scene";

/** Absatz, der sich beim Lesen füllt. Vorleseprogramme bekommen den ganzen Satz. */
export function FillText({ text, className }: { text: string; className?: string }) {
  return (
    <Scene as="p" effect="fill" className={className}>
      <span className="mg-sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(" ").map((w, i) => (
          <span key={i} data-part="word">
            {w}{" "}
          </span>
        ))}
      </span>
    </Scene>
  );
}
