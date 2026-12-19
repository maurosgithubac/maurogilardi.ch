"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { chf, dateCh } from "@/components/admin/admin-ui";
import { STATUS_LABEL, STATUS_TONE, displayStatus, todayIso, type InvoiceRow } from "@/lib/invoices";

/** Alle Rechnungen eines Kontakts mit Nummer, Status und dem wichtigsten Schritt: als versendet markieren. */
export function MemberInvoices({ invoices, missing }: { invoices: InvoiceRow[]; missing: boolean }) {
  const router = useRouter();
  const today = todayIso();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function markSent(id: string) {
    setBusyId(id);
    setErr(null);
    try {
      const res = await fetch(`/api/admin/invoices/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "versendet" }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Konnte nicht gespeichert werden.");
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Konnte nicht gespeichert werden.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="ap-card mb-invoices" aria-labelledby="invoices-heading">
      <div className="ap-card-head">
        <h2 id="invoices-heading" className="ap-h2">
          Rechnungen
        </h2>
        <span className="ap-count">{invoices.length}</span>
      </div>
      {missing ? (
        <p className="ap-hint">Der Rechnungsverlauf ist in der Datenbank noch nicht eingerichtet (Migration 032/033).</p>
      ) : invoices.length === 0 ? (
        <div className="ap-empty mb-empty">
          <p className="ap-empty-title">Noch keine Rechnung</p>
          <p className="ap-empty-text">Sobald du eine Rechnung erstellst, steht sie hier mit ihrer Nummer und ihrem Status.</p>
        </div>
      ) : (
        <ul className="mb-pay-list">
          {invoices.map((inv) => {
            const status = displayStatus(inv, today);
            return (
              <li key={inv.id} className="mb-pay mb-inv">
                <div className="mb-pay-main">
                  <Link href={`/admin/finanzen/rechnungsverlauf?nr=${encodeURIComponent(inv.number)}`} className="mb-inv-no">
                    {inv.number}
                  </Link>
                  <span className="mb-pay-amount">{chf(Number(inv.total_chf))}</span>
                </div>
                <div className="mb-pay-meta">
                  <span className={`ap-pill ap-pill--${STATUS_TONE[status]}`}>{STATUS_LABEL[status]}</span>
                  <span>vom {dateCh(inv.issue_date)}</span>
                  {inv.season ? <span>Saison {inv.season}</span> : null}
                  <span>fällig {dateCh(inv.due_date)}</span>
                </div>
                {inv.status === "entwurf" ? (
                  <button
                    type="button"
                    className="ap-btn ap-btn--secondary ap-btn--sm"
                    disabled={busyId !== null}
                    onClick={() => void markSent(inv.id)}
                  >
                    {busyId === inv.id ? "…" : "Als versendet markieren"}
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      {err ? <p className="ap-banner">{err}</p> : null}
    </section>
  );
}
