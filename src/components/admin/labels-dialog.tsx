"use client";

import { useEffect, useState } from "react";

const SLOTS = 21;

/**
 * Etiketten für Avery Zweckform 3652 (21 pro A4-Bogen) als Word-Datei.
 * Angebrauchter Bogen: auf das erste freie Feld tippen, dann beginnt der Druck dort.
 */
export function LabelsDialog({ open, ids, onClose }: { open: boolean; ids: string[]; onClose: () => void }) {
  const [start, setStart] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setStart(1);
      setError(null);
      setInfo(null);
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

  async function download() {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const res = await fetch("/api/admin/labels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, start }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Etiketten konnten nicht erstellt werden.");
      }
      const count = Number(res.headers.get("X-Labels-Count") ?? 0);
      const skipped = Number(res.headers.get("X-Labels-Skipped") ?? 0);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Etiketten-Avery-3652-${new Date().toISOString().slice(0, 10)}.docx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setInfo(
        `${count} Etiketten heruntergeladen.${skipped ? ` ${skipped} ohne vollständige Adresse übersprungen.` : ""} In Word mit 100 % drucken (nicht «An Seite anpassen»).`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Etiketten konnten nicht erstellt werden.");
    } finally {
      setBusy(false);
    }
  }

  const sheets = Math.ceil((start - 1 + ids.length) / SLOTS);

  return (
    <div className="ap-dialog-backdrop" role="presentation" onClick={onClose}>
      <div className="ap-dialog iv-dialog" role="dialog" aria-modal="true" aria-labelledby="labels-title" onClick={(e) => e.stopPropagation()}>
        <div className="iv-dialog-head">
          <p className="ap-eyebrow">Avery Zweckform 3652 · A4 · 21 Etiketten</p>
          <h2 id="labels-title" className="ap-h2">
            {ids.length} Etiketten drucken
          </h2>
        </div>

        <fieldset className="iv-group">
          <legend className="ap-label iv-group-label">Bogen schon angebraucht? Erstes freies Feld antippen</legend>
          <div className="lb-sheet" role="radiogroup" aria-label="Erstes freies Etikett">
            {Array.from({ length: SLOTS }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={start === n}
                className={`lb-slot${n < start ? " is-used" : ""}${n === start ? " is-start" : ""}`}
                onClick={() => setStart(n)}
              >
                {n}
              </button>
            ))}
          </div>
          <p className="iv-dialog-note">
            {start === 1 ? "Neuer Bogen: Start oben links." : `Start bei Feld ${start}, die grauen Felder bleiben leer.`} {sheets === 1 ? "1 Bogen" : `${sheets} Bogen`}.
          </p>
        </fieldset>

        {info ? <p className="mb-special-done" role="status">{info}</p> : null}
        {error ? <p className="ap-banner">{error}</p> : null}

        <div className="ap-dialog-foot">
          <button type="button" className="ap-btn ap-btn--ghost" onClick={onClose}>
            Schliessen
          </button>
          <button type="button" className={`ap-btn ap-btn--primary${busy ? " is-loading" : ""}`} disabled={busy || ids.length === 0} onClick={() => void download()}>
            {busy ? "Erstelle…" : "Word-Datei herunterladen"}
          </button>
        </div>
      </div>
    </div>
  );
}
