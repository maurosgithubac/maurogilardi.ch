import Image from "next/image";
import type { ReactNode } from "react";
import { DotTitle } from "@/components/scene/dot-title";
import { Scene } from "@/components/scene/scene";
import { aboutGalleryAltFromFilename, aboutGalleryImageSrc } from "@/lib/about-gallery-images";

/** Auswahl aus public/brand-assets/gallerie: Tour, Training, Anlässe gemischt */
const FILES = [
  "IMG_4049.jpg",
  "GRF00856 - Kopie.jpg",
  "mauro&friends-243.jpg",
  "swing_dynamic.jpg",
  "PXL_20250608_160138697.MP.jpg",
  "197.jpg",
  "dynamic_bunker.jpg",
  "1L9A9274.JPG",
  "mauro-82.jpg",
  "FB_IMG_1749420674850.jpg",
  "mauro gilardi-17.jpg",
  "GRF00895 - Kopie.jpg",
];

/** Flug durch die Galerie. */
export function PhotoTunnel({ title, titleId, action, count = FILES.length }: { title: string; titleId: string; action?: ReactNode; count?: number }) {
  const files = FILES.slice(0, count);
  return (
    <Scene effect="tunnel" className="sc-tunnel" theme="dark" length={files.length * 0.3} lengthPhone={files.length * 0.24} labelledBy={titleId}>
      <ul className="sc-tunnel__list">
        {files.map((f) => (
          <li key={f} data-part="item">
            <Image src={aboutGalleryImageSrc(f)} alt={aboutGalleryAltFromFilename(f)} fill sizes="(max-width: 899px) 90vw, 45vw" />
          </li>
        ))}
      </ul>
      <div className="sc-tunnel__copy" data-part="title">
        <h2 id={titleId} className="sc-title">
          <DotTitle text={title} at="0.08,1" />
        </h2>
        {action}
      </div>
    </Scene>
  );
}
