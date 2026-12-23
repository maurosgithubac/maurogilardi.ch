import Link from "next/link";
import { getPublicWallNames, getSupporterCount } from "@/lib/public-stats";

/** Alle Gönnerinnen und Gönner, gross gesetzt. Namen kommen aus dem Admin (Schalter «Auf Website»). */
export async function ThanksWall() {
  const [count, wall] = await Promise.all([getSupporterCount(), getPublicWallNames()]);
  const names = [...wall].sort((a, b) => a.localeCompare(b, "de-CH", { sensitivity: "base" }));
  if (names.length === 0) return null;

  return (
    <section className="mg-thanks" aria-labelledby="mg-thanks-title">
      <h2 id="mg-thanks-title" className="mg-h2">
        Diese Leute bringen mich auf die Tour. Merci.
      </h2>
      <ul className="mg-thanks__names">
        {names.map((n, i) => (
          <li key={`${n}-${i}`}>{n}</li>
        ))}
        <li className="mg-thanks__you">
          <Link href="/sponsoring#modelle" data-track="wall_join_click">
            Du als Nummer {count + 1}
          </Link>
        </li>
      </ul>
    </section>
  );
}
