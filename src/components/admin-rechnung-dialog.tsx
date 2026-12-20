"use client";

import { useEffect, useState } from "react";

export type RechnungStatusWahl = "neu" | "bestand";
/** status "auto" kommt nur bei mehreren Kontakten zurück: dann wird pro Kontakt erkannt. */
export type RechnungWahl = { status: RechnungStatusWahl | "auto"; season: number };

type Props = {
  open: boolean;
  /** Ein Name oder bei Mehrfachauswahl die Namen aller gewählten Kontakte */
  names: string[];
  artLabel: string;
  /**
   * Erstes Jahr mit einer Zahlung (nur bei einem Kontakt). Daraus wird «Neu» oder «Bestehend» erkannt:
   * Wer vor der gewählten Saison schon bezahlt hat, ist bestehend.
   */
  firstPaidYear?: number | null;
  busy?: boolean;
  onClose: () => void;
  onConfirm: (wahl: RechnungWahl) => void;
};

/** Neu oder bestehend, aus dem ersten bezahlten Jahr und der Saison */
export function detectStatus(firstPaidYear: number | null | undefined, season: number): RechnungStatusWahl {
  return firstPaidYear != null && firstPaidYear < season ? "bestand" : "neu";
}

/**
 * Ein Schritt vor dem Rechnungs-Entwurf: Saison wählen. Ob neues oder bestehendes Mitglied,
 * wird aus den Zahlungen erkannt und lässt sich bei Bedarf ändern.
 */
export function AdminRechnungDialog({ open, names, artLabel, firstPaidYear, busy, onClose, onConfirm }: Props) {
  const current = new Date().getFullYear();
  const seasons = [current, current + 1];
  const many = names.length > 1;
  const [season, setSeason] = useState<number>(current);
  const [override, setOverride] = useState<RechnungStatusWahl | null>(null);
  const [wasOpen, setWasOpen] = useState(open);

  // Beim Öffnen zurücksetzen (während des Renderns, ohne Effekt)
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setSeason(current);
      setOverride(null);
    }
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const detected = detectStatus(firstPaidYear, season);
  const status = override ?? detected;
  const title = many ? `${names.length} Rechnungen` : `Rechnung für ${names[0] ?? ""}`;

  return (
    <div className="ap-dialog-backdrop" role="presentation" onClick={onClose}>
      <div
        className="ap-dialog iv-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rechnung-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="iv-dialog-head">
          <p className="ap-eyebrow">{artLabel}</p>
          <h2 id="rechnung-dialog-title" className="ap-h2">
            {title}
          </h2>
          {many ? <p className="iv-dialog-names">{names.join(", ")}</p> : null}
        </div>

        <fieldset className="iv-group">
          <legend className="ap-label iv-group-label">Saison</legend>
          <div className="iv-choices">
            {seasons.map((y) => (
              <button key={y} type="button" className="iv-choice" aria-pressed={season === y} onClick={() => setSeason(y)}>
                <span className="iv-choice-check" aria-hidden="true" />
                <span className="iv-choice-title">{y}</span>
                <span className="iv-choice-sub">{y === current ? "Laufende Saison" : "Kommende Saison"}</span>
              </button>
            ))}
          </div>
        </fieldset>

        {many ? (
          <p className="iv-dialog-note">
            Ob neu oder bestehend, erkenne ich pro Kontakt an den Zahlungen. Du bekommst {names.length} Entwürfe, je einen pro Kontakt.
            Fragt der Browser, ob er mehrere Dateien laden darf, bitte erlauben.
          </p>
        ) : (
          <div className="iv-status-line">
            <span>
              Text für {status === "bestand" ? "bestehendes" : "neues"} Mitglied
              {override ? "" : " (erkannt)"}
            </span>
            <button type="button" className="ap-linkbtn" onClick={() => setOverride(status === "bestand" ? "neu" : "bestand")}>
              {status === "bestand" ? "Als neu schreiben" : "Als bestehend schreiben"}
            </button>
          </div>
        )}

        <div className="ap-dialog-foot">
          <button type="button" className="ap-btn ap-btn--ghost" onClick={onClose}>
            Abbrechen
          </button>
          <button
            type="button"
            className={`ap-btn ap-btn--primary${busy ? " is-loading" : ""}`}
            disabled={busy}
            onClick={() => onConfirm({ status: many ? "auto" : status, season })}
          >
            {busy ? "Erstelle…" : many ? `${names.length} Entwürfe erstellen` : "Entwurf erstellen"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Anzeigename der Art aus Profil oder Anmeldung. */
export function artLabelOf(m: { membership_id: string; category?: string | null }): string {
  if (m.membership_id === "sponsoring" || m.category === "sponsor") return "Sponsor";
  if (m.membership_id === "partner" || m.category === "partner") return "Partner";
  return "Gönner";
}
