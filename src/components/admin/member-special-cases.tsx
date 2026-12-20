"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { chf } from "@/components/admin/admin-ui";
import { startYearOf, type GoennerAmountChange, type GoennerMemberRow } from "@/lib/goenner-finance";

type Mode = "amount" | "start" | "prepay" | "pause" | null;

/**
 * Sonderfälle mit je einem Knopf, damit nichts in den Stammdaten «verbogen» werden muss
 * und die Matrix für frühere Jahre stimmt:
 * Betrag ändert sich ab einem Jahr · startet erst später · Vorauszahlung fürs nächste Jahr · pausieren/Austritt.
 */
export function MemberSpecialCases({
  member,
  changes,
  expected,
}: {
  member: GoennerMemberRow;
  changes: GoennerAmountChange[];
  /** Aktueller Jahresbetrag als Vorschlag */
  expected: number;
}) {
  const router = useRouter();
  const current = new Date().getFullYear();
  const next = current + 1;
  const [mode, setMode] = useState<Mode>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const start = startYearOf(member);
  const today = new Date().toISOString().slice(0, 10);

  async function call(url: string, init: RequestInit, success: string) {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const res = await fetch(url, { headers: { "Content-Type": "application/json" }, ...init });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Speichern fehlgeschlagen.");
      setMode(null);
      setDone(success);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Speichern fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  function saveAmount(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const year = Number(fd.get("from_year"));
    void call(
      `/api/admin/goenner-members/${member.id}/amount-changes`,
      { method: "POST", body: JSON.stringify({ from_year: year, amount_chf: fd.get("amount_chf"), note: fd.get("note") }) },
      `Gespeichert: ab ${year} gilt der neue Betrag. Frühere Jahre bleiben unverändert.`,
    );
  }

  function saveStart(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const year = Number(new FormData(e.currentTarget).get("year"));
    void call(
      `/api/admin/goenner-members/${member.id}`,
      { method: "PATCH", body: JSON.stringify({ member_since: `${year}-01-01` }) },
      `Gespeichert: dabei ab ${year}. Vorher wird nichts als offen gezählt.`,
    );
  }

  function savePrepay(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const season = Number(fd.get("season"));
    void call(
      "/api/admin/goenner-payments",
      {
        method: "POST",
        body: JSON.stringify({
          member_id: member.id,
          amount_chf: fd.get("amount_chf"),
          paid_on: fd.get("paid_on"),
          season,
          membership_id: member.membership_id,
          method: fd.get("method"),
          note: `Vorauszahlung für ${season}`,
        }),
      },
      `Gespeichert: Zahlung zählt für die Saison ${season}.`,
    );
  }

  function togglePause() {
    void call(
      `/api/admin/goenner-members/${member.id}`,
      { method: "PATCH", body: JSON.stringify({ active: !member.active }) },
      member.active ? "Auf inaktiv gesetzt. Ab jetzt wird nichts mehr als offen gezählt." : "Wieder aktiv.",
    );
  }

  const buttons: { id: Exclude<Mode, null>; label: string; sub: string }[] = [
    { id: "amount", label: "Betrag ändert sich", sub: "z. B. «ab nächstem Jahr 1000»" },
    { id: "start", label: "Startet erst später", sub: "z. B. «ab 2027 bin ich dabei»" },
    { id: "prepay", label: "Zahlung fürs nächste Jahr", sub: `z. B. im Dezember für ${next} bezahlt` },
    { id: "pause", label: member.active ? "Pausieren / Austritt" : "Wieder aktivieren", sub: member.active ? "zählt danach nicht mehr als offen" : "zählt wieder als Mitglied" },
  ];

  return (
    <section className="ap-card mb-special" aria-labelledby="special-heading">
      <div className="ap-card-head">
        <h2 id="special-heading" className="ap-h2">
          Sonderfälle
        </h2>
      </div>

      {changes.length > 0 || (start && start > current) ? (
        <ul className="mb-special-list">
          {start && start > current ? <li>Dabei ab {start}</li> : null}
          {changes.map((c) => (
            <li key={c.id}>
              <span>
                Ab {c.from_year}: <strong>{chf(c.amount_chf)}</strong> pro Jahr{c.note ? ` · ${c.note}` : ""}
              </span>
              <button
                type="button"
                className="ap-linkbtn"
                disabled={busy}
                onClick={() =>
                  void call(`/api/admin/goenner-members/${member.id}/amount-changes?change=${c.id}`, { method: "DELETE" }, "Betragswechsel entfernt.")
                }
              >
                entfernen
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mb-special-grid">
        {buttons.map((b) => (
          <button
            key={b.id}
            type="button"
            className="mb-special-btn"
            aria-expanded={mode === b.id}
            disabled={busy}
            onClick={() => {
              setDone(null);
              setError(null);
              setMode(mode === b.id ? null : b.id);
            }}
          >
            <span className="mb-special-title">{b.label}</span>
            <span className="mb-special-sub">{b.sub}</span>
          </button>
        ))}
      </div>

      {mode === "amount" ? (
        <form className="mb-special-form" onSubmit={saveAmount}>
          <label className="ap-field">
            <span className="ap-label">Ab Jahr</span>
            <select className="ap-select" name="from_year" defaultValue={next}>
              {[current, next, next + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <label className="ap-field">
            <span className="ap-label">Neuer Betrag pro Jahr (CHF)</span>
            <input className="ap-input" name="amount_chf" inputMode="decimal" required placeholder={expected ? String(expected) : "1000"} />
          </label>
          <label className="ap-field ap-span-2">
            <span className="ap-label">Notiz (optional)</span>
            <input className="ap-input" name="note" maxLength={300} placeholder="z. B. «hat am Turnier zugesagt»" />
          </label>
          <button type="submit" className="ap-btn ap-btn--primary" disabled={busy}>
            Speichern
          </button>
        </form>
      ) : null}

      {mode === "start" ? (
        <form className="mb-special-form" onSubmit={saveStart}>
          <label className="ap-field">
            <span className="ap-label">Dabei ab Jahr</span>
            <select className="ap-select" name="year" defaultValue={next}>
              {[current, next, next + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="ap-btn ap-btn--primary" disabled={busy}>
            Speichern
          </button>
        </form>
      ) : null}

      {mode === "prepay" ? (
        <form className="mb-special-form" onSubmit={savePrepay}>
          <label className="ap-field">
            <span className="ap-label">Betrag (CHF)</span>
            <input className="ap-input" name="amount_chf" inputMode="decimal" required defaultValue={expected ? String(expected) : ""} />
          </label>
          <label className="ap-field">
            <span className="ap-label">Bezahlt am</span>
            <input className="ap-input" name="paid_on" type="date" required defaultValue={today} />
          </label>
          <label className="ap-field">
            <span className="ap-label">Gilt für Saison</span>
            <select className="ap-select" name="season" defaultValue={next}>
              {[current, next].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <label className="ap-field">
            <span className="ap-label">Wie bezahlt</span>
            <select className="ap-select" name="method" defaultValue="bank">
              <option value="bank">Bank</option>
              <option value="twint">TWINT</option>
              <option value="cash">Bar</option>
              <option value="other">Andere</option>
            </select>
          </label>
          <button type="submit" className="ap-btn ap-btn--primary" disabled={busy}>
            Zahlung speichern
          </button>
        </form>
      ) : null}

      {mode === "pause" ? (
        <div className="mb-special-form">
          <p className="ap-hint">
            {member.active
              ? "Der Kontakt bleibt gespeichert, mit allen Zahlungen. Er wird nur nicht mehr als offen gezählt und bekommt keine Rechnungen mehr."
              : "Der Kontakt zählt wieder als Mitglied und kann Rechnungen bekommen."}
          </p>
          <button type="button" className="ap-btn ap-btn--primary" disabled={busy} onClick={togglePause}>
            {member.active ? "Ja, pausieren" : "Ja, wieder aktivieren"}
          </button>
        </div>
      ) : null}

      {done ? <p className="mb-special-done" role="status">{done}</p> : null}
      {error ? <p className="ap-banner">{error}</p> : null}
    </section>
  );
}
