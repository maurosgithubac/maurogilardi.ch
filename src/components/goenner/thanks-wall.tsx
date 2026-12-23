import Link from "next/link";
import { Scene } from "@/components/scene/scene";
import { getPublicWallNames, getSupporterCount } from "@/lib/public-stats";

/** Alle Gönnerinnen und Gönner als Ball aus Namen, der sich beim Scrollen zur Liste ausrollt. Namen kommen aus dem Admin (Schalter «Auf Website»). */
export async function ThanksWall() {
  const [count, wall] = await Promise.all([getSupporterCount(), getPublicWallNames()]);
  const names = [...wall].sort((a, b) => a.localeCompare(b, "de-CH", { sensitivity: "base" }));
  if (names.length === 0) return null;

  return (
    <Scene effect="names" className="sc-names" theme="dark" length={1.5} lengthPhone={1.3} labelledBy="mg-thanks-title">
      <h2 id="mg-thanks-title" className="sc-names__title">
        Diese Leute bringen mich auf die Tour. Merci.
      </h2>
      <div className="sc-names__box">
        <ul data-part="list">
          {names.map((n, i) => (
            <li key={`${n}-${i}`}>{n}</li>
          ))}
          <li className="sc-names__you">
            <Link href="/sponsoring#modelle" data-track="wall_join_click">
              Du als Nummer {count + 1}
            </Link>
          </li>
        </ul>
      </div>
    </Scene>
  );
}
