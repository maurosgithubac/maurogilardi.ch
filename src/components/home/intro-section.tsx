import Image from "next/image";
import Link from "next/link";

export function IntroSection() {
  return (
    <section id="story" className="hn-intro" aria-labelledby="hn-intro-title">
      <div className="hn-intro__photo">
        <Image
          src="/brand-assets/images/home/mauro-gilardi-portrait.jpg"
          alt="Porträt von Mauro Gilardi, Schweizer Golfprofi"
          fill
          sizes="(max-width: 899px) 100vw, 50vw"
          className="hn-cover"
        />
      </div>
      <div className="hn-intro__copy">
        <h2 id="hn-intro-title" className="hn-h2">
          Mein Ziel ist die DP World Tour.
        </h2>
        <Link href="/ueber-mich" className="mg-btn mg-btn--dark mg-btn--lg">
          Über mich
        </Link>
      </div>
    </section>
  );
}
