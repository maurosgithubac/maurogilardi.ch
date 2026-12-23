import Image from "next/image";
import Link from "next/link";
import { DotTitle } from "@/components/scene/dot-title";
import { Scene } from "@/components/scene/scene";

/** Über mich in Kurzform: Das Porträt richtet sich auf und füllt das Bild. */
export function IntroSection() {
  return (
    <Scene effect="rise" id="story" className="sc-rise" theme="dark" length={1.1} lengthPhone={0.9} labelledBy="hn-intro-title">
      <div className="sc-rise__plane" data-part="plane">
        <Image
          src="/brand-assets/images/home/mauro-gilardi-portrait.jpg"
          alt="Porträt von Mauro Gilardi, Schweizer Golfprofi"
          fill
          quality={85}
          sizes="100vw"
          style={{ objectPosition: "50% 22%" }}
        />
      </div>
      <div className="sc-rise__copy" data-part="text">
        <h2 id="hn-intro-title" className="sc-title">
          <DotTitle text="Mein Ziel ist die DP World Tour." at="0.5,0.97" />
        </h2>
        <Link href="/ueber-mich" className="mg-btn mg-btn--light mg-btn--lg">
          Über mich
        </Link>
      </div>
    </Scene>
  );
}
