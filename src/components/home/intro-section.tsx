import Image from "next/image";
import Link from "next/link";

/** Wer ich bin, in einem Atemzug. */
export function IntroSection() {
  return (
    <section id="story" className="hn-intro" aria-labelledby="hn-intro-title">
      <div className="hn-intro__photo">
        <Image
          src="/brand-assets/images/home/mauro-gilardi-portrait.jpg"
          alt="Porträt von Mauro Gilardi, Schweizer Golfprofi"
          fill
          sizes="(max-width: 900px) 100vw, 46vw"
          className="hn-cover"
        />
      </div>
      <div className="hn-intro__copy">
        <h2 id="hn-intro-title" className="hn-h2">
          Ich bin Mauro. Mein Ziel ist die DP World Tour.
        </h2>
        <div className="hn-prose">
          <p>
            Profi bin ich seit 2022. Angefangen habe ich mit Golf 2005, lange neben Unihockey und Eishockey. Bis im August
            2024 hatte ich noch einen Job in der Informatik. Dann habe ich gekündigt und alles auf Golf gesetzt.
          </p>
          <p>
            Ich führe meine Karriere wie ein Unternehmen: mit klaren Zielen, offenen Zahlen und Menschen, die mich tragen.
          </p>
        </div>
        <Link href="/ueber-mich" className="mg-link-arrow">
          Mehr über mich
        </Link>
      </div>
    </section>
  );
}
