import Image from "next/image";
import type { ReactNode } from "react";
import { DotTitle } from "@/components/scene/dot-title";
import { Scene } from "@/components/scene/scene";
import { equipmentBag, type EquipmentBagItem } from "@/content/equipment";

/** Zerlegt «Marke Modell · Loft · Bounce» aus dem Inhalt in Name und Angaben. */
function spec(item: EquipmentBagItem) {
  const [name, ...details] = item.head.split("·").map((part) => part.trim());
  const rows = details.map((d) =>
    d.includes("°") ? { label: "Loft", value: d } : /^bounce\s/i.test(d) ? { label: "Bounce", value: d.replace(/^bounce\s+/i, "") } : { label: "Detail", value: d },
  );
  if (item.shaft) rows.push({ label: item.id === "putter" ? "Ausführung" : "Schaft", value: item.shaft });
  return { name, rows };
}

/** Die Schläger drehen sich als Karussell nach vorn. `detail` zeigt zusätzlich Loft und Schaft. */
export function ClubRing({ title, titleId, detail = false, action }: { title: string; titleId: string; detail?: boolean; action?: ReactNode }) {
  const step = detail ? 0.5 : 0.26;
  return (
    <Scene effect="ring" className="sc-ring" length={equipmentBag.length * step} lengthPhone={equipmentBag.length * (detail ? 0.42 : 0.22)} labelledBy={titleId}>
      <h2 id={titleId} className="sc-title sc-ring__title">
        <DotTitle text={title} at="-0.03,1" />
      </h2>
      <ol className="sc-ring__list">
        {equipmentBag.map((item) => {
          const { name, rows } = spec(item);
          return (
            <li key={item.id}>
              {item.imageSrc ? (
                <div className="sc-ring__club" data-part="item">
                  <Image src={item.imageSrc} alt="" width={1200} height={999} sizes="(max-width: 899px) 90vw, 50vw" />
                </div>
              ) : null}
              <div className="sc-ring__text" data-part="text">
                <h3>{item.slot}</h3>
                <p>{name}</p>
                {detail ? (
                  <dl>
                    {rows.map((r) => (
                      <div key={r.label}>
                        <dt>{r.label}</dt>
                        <dd>{r.value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      <div className="sc-bar" aria-hidden="true">
        <span data-part="bar" />
      </div>
      {action ? <div className="sc-action">{action}</div> : null}
    </Scene>
  );
}
