"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { IconClose, IconCopy, IconDownload, IconSearch } from "@/components/admin/admin-icons";
import { chf, chfCompact, dateCh } from "@/components/admin/admin-ui";
import { AdminPageHeader } from "@/components/admin/ui/admin-page-header";
import { METHOD_LABEL, daysSince, downloadCsv, toCsv } from "@/lib/finance-ledger";
import {
  EVENT_LABEL,
  STATUS_LABEL,
  STATUS_TONE,
  displayStatus,
  paidAmount,
  todayIso,
  type DisplayStatus,
  type InvoiceEventRow,
  type InvoiceRow,
} from "@/lib/invoices";

type Filter = "alle" | "offen" | "ueberfaellig" | "bezahlt" | "storniert";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "alle", label: "Alle" },
  { id: "offen", label: "Offen" },
  { id: "ueberfaellig", label: "Überfällig" },
  { id: "bezahlt", label: "Bezahlt" },
  { id: "storniert", label: "Storniert" },
];

const OPEN: DisplayStatus[] = ["entwurf", "versendet", "teilbezahlt", "ueberfaellig"];

export function InvoiceHistory({
  invoices,
  events,
  missing,
  error,
  focusNumber,
}: {
  invoices: InvoiceRow[];
  events: InvoiceEventRow[];
  missing: boolean;
  error: string | null;
  /** Aus ?nr=…: diese Rechnung direkt öffnen (z. B. von der Kontaktseite) */
  focusNumber?: string;
}) {
  const today = todayIso();
  const focus = focusNumber ? invoices.find((i) => i.number === focusNumber) ?? null : null;
  const [filter, setFilter] = useState<Filter>(focus ? "alle" : "offen");
  const [q, setQ] = useState(focus ? focus.number : "");
  const [openId, setOpenId] = useState<string | null>(focus?.id ?? null);

  const byInvoice = useMemo(() => {
    const m = new Map<string, InvoiceEventRow[]>();
    for (const e of events) m.set(e.invoice_id, [...(m.get(e.invoice_id) ?? []), e]);
    return m;
  }, [events]);

  const rows = invoices.map((inv) => {
    const ev = byInvoice.get(inv.id) ?? [];
    const paid = paidAmount(ev);
    const status = displayStatus(inv, today);
    return { inv, ev, paid, rest: Math.max(0, inv.total_chf - paid), status };
  });

  const kpi = {
    open: rows.filter((r) => OPEN.includes(r.status)).reduce((s, r) => s + r.rest, 0),
    openN: rows.filter((r) => OPEN.includes(r.status)).length,
    over: rows.filter((r) => r.status === "ueberfaellig").reduce((s, r) => s + r.rest, 0),
    overN: rows.filter((r) => r.status === "ueberfaellig").length,
    paidYear: rows.filter((r) => r.inv.year === Number(today.slice(0, 4))).reduce((s, r) => s + r.paid, 0),
    total: rows.length,
  };

  const needle = q.trim().toLowerCase();
  const shown = rows
    .filter((r) =>
      filter === "alle"
        ? true
        : filter === "offen"
          ? OPEN.includes(r.status)
          : filter === "storniert"
            ? r.status === "storniert" || r.status === "abgeschrieben"
            : r.status === filter,
    )
    .filter((r) => !needle || `${r.inv.number} ${r.inv.recipient_name} ${r.inv.recipient_email} ${r.inv.total_chf}`.toLowerCase().includes(needle));
  const count = (f: Filter) =>
    rows.filter((r) =>
      f === "alle" ? true : f === "offen" ? OPEN.includes(r.status) : f === "storniert" ? r.status === "storniert" || r.status === "abgeschrieben" : r.status === f,
    ).length;

  const current = rows.find((r) => r.inv.id === openId) ?? null;
  const router = useRouter();
  const [payingId, setPayingId] = useState<string | null>(null);
  const [payErr, setPayErr] = useState<string | null>(null);

  /** Ein Klick: ganzer Rest heute per Bank bezahlt. Gönner-Rechnungen landen so auch in Matrix und Budget. */
  async function quickPaid(id: string, rest: number) {
    setPayingId(id);
    setPayErr(null);
    try {
      const res = await fetch(`/api/admin/invoices/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "zahlung", amount: rest.toFixed(2), method: "bank", date: todayIso() }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Konnte nicht verbucht werden.");
      router.refresh();
    } catch (e) {
      setPayErr(e instanceof Error ? e.message : "Konnte nicht verbucht werden.");
    } finally {
      setPayingId(null);
    }
  }

  function exportCsv() {
    downloadCsv(
      `rechnungen-${today}.csv`,
      toCsv(
        ["Nummer", "Empfänger", "E-Mail", "Datum", "Fällig", "Betrag CHF", "Bezahlt CHF", "Rest CHF", "Status", "Mahnstufe"],
        shown.map((r) => [r.inv.number, r.inv.recipient_name, r.inv.recipient_email, dateCh(r.inv.issue_date), dateCh(r.inv.due_date), r.inv.total_chf.toFixed(2), r.paid.toFixed(2), r.rest.toFixed(2), STATUS_LABEL[r.status], r.inv.reminder_level]),
      ),
    );
  }

  return (
    <div className="ap-page fin-page ap-stagger">
      <AdminPageHeader
        eyebrow="Finanzen"
        title="Rechnungsverlauf"
        description="Jede erstellte Rechnung mit Status, Fälligkeit, Zahlungen und Verlauf. Überfällig wird automatisch, sobald das Zahlungsziel vorbei ist."
        actions={
          <>
            <button type="button" className="ap-btn ap-btn--secondary" onClick={exportCsv} disabled={missing}>
              <IconDownload size={16} /> CSV
            </button>
            <Link href="/admin/rechnungen" className="ap-btn ap-btn--primary">
              <IconCopy size={16} /> Neue Rechnung
            </Link>
          </>
        }
      />

      {missing ? (
        <section className="ap-card fin-setup">
          <h2 className="ap-card-title">Rechnungsverlauf einmalig einrichten</h2>
          <p>
            Die Datenbank hat die Tabellen für den Verlauf noch nicht. Öffne in Supabase den SQL Editor, füge den Inhalt von{" "}
            <code>supabase/032_invoices.sql</code> ein und klicke auf «Run». Danach wird jede Rechnung, die du unter «Rechnung erstellen» als PDF herunterlädst, hier gespeichert.
          </p>
          {error ? <p className="ap-hint">Meldung der Datenbank: {error}</p> : null}
        </section>
      ) : (
        <>
          <dl className="fin-kpi-row">
            <div><dt>Offen</dt><dd>{chfCompact(kpi.open)}</dd><span>{kpi.openN} Rechnungen</span></div>
            <div className={kpi.overN ? "is-alert" : ""}><dt>Überfällig</dt><dd>{chfCompact(kpi.over)}</dd><span>{kpi.overN} Rechnungen</span></div>
            <div><dt>Bezahlt {today.slice(0, 4)}</dt><dd>{chfCompact(kpi.paidYear)}</dd><span>über Rechnungen</span></div>
            <div><dt>Rechnungen total</dt><dd>{kpi.total}</dd><span>seit Beginn des Verlaufs</span></div>
          </dl>

          <section className="ap-card fin-filters">
            <div className="fin-filter-row">
              <div className="ap-tabs" role="group" aria-label="Status">
                {FILTERS.map((f) => (
                  <button key={f.id} type="button" className="ap-tab" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
                    {f.label}
                    <span className="ap-tab-count">{count(f.id)}</span>
                  </button>
                ))}
              </div>
              <label className="fin-search">
                <IconSearch size={16} />
                <input className="ap-input" type="search" id="inv-q" placeholder="Nummer, Name, Betrag" value={q} onChange={(e) => setQ(e.target.value)} />
              </label>
            </div>
          </section>

          {payErr ? <p className="ap-banner">{payErr}</p> : null}
          <section className="ap-card ap-card--flush">
            <div className="ap-table-wrap">
              <table className="ap-table fin-table">
                <thead>
                  <tr><th>Nummer</th><th>Empfänger</th><th>Datum</th><th>Fällig</th><th className="ap-num">Betrag</th><th className="ap-num">Rest</th><th>Status</th><th><span className="sr-only">Bezahlt</span></th></tr>
                </thead>
                <tbody>
                  {shown.length === 0 ? (
                    <tr className="ap-empty-row">
                      <td colSpan={8}>
                        <p className="ap-hint">{rows.length === 0 ? "Noch keine Rechnungen im Verlauf. Erstelle eine unter «Neue Rechnung»." : "Keine Rechnungen für diesen Filter."}</p>
                      </td>
                    </tr>
                  ) : (
                    shown.map((r) => {
                      const late = r.status === "ueberfaellig" ? daysSince(r.inv.due_date) : null;
                      return (
                        <tr key={r.inv.id} className="fin-click" onClick={() => setOpenId(r.inv.id)}>
                          <td><button type="button" className="fin-linkbtn" onClick={() => setOpenId(r.inv.id)}>{r.inv.number}</button></td>
                          <td><span className="ap-row-title">{r.inv.recipient_name}</span>{r.inv.recipient_email ? <span className="ap-row-sub">{r.inv.recipient_email}</span> : null}</td>
                          <td className="fin-nowrap">{dateCh(r.inv.issue_date)}</td>
                          <td className="fin-nowrap">{dateCh(r.inv.due_date)}{late ? <span className="ap-row-sub fin-err">{late} Tage drüber</span> : null}</td>
                          <td className="ap-num">{chf(r.inv.total_chf)}</td>
                          <td className="ap-num fin-strong">{r.rest > 0 && r.status !== "storniert" ? chf(r.rest) : "—"}</td>
                          <td>
                            <span className={`ap-pill ap-pill--${STATUS_TONE[r.status]}`}>{STATUS_LABEL[r.status]}</span>
                            {r.inv.reminder_level > 0 ? <span className="ap-row-sub">{r.inv.reminder_level === 1 ? "erinnert" : "gemahnt"}</span> : null}
                          </td>
                          <td className="fin-nowrap">
                            {OPEN.includes(r.status) && r.rest > 0 ? (
                              <button
                                type="button"
                                className="ap-btn ap-btn--secondary ap-btn--sm"
                                disabled={payingId !== null}
                                title={`Ganzen Restbetrag ${chf(r.rest)} heute als bezahlt verbuchen`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void quickPaid(r.inv.id, r.rest);
                                }}
                              >
                                {payingId === r.inv.id ? "…" : "✓ Bezahlt"}
                              </button>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {current ? <InvoiceDrawer key={current.inv.id} row={current} onClose={() => setOpenId(null)} /> : null}
    </div>
  );
}

function InvoiceDrawer({
  row,
  onClose,
}: {
  row: { inv: InvoiceRow; ev: InvoiceEventRow[]; paid: number; rest: number; status: DisplayStatus };
  onClose: () => void;
}) {
  const router = useRouter();
  const { inv, ev, paid, rest, status } = row;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [amount, setAmount] = useState(rest > 0 ? rest.toFixed(2) : "");
  const [method, setMethod] = useState("bank");
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function act(action: string, extra: Record<string, unknown> = {}) {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(`/api/admin/invoices/${inv.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Aktion fehlgeschlagen.");
      setNote("");
      setConfirmCancel(false);
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Aktion fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  const closed = status === "bezahlt" || status === "storniert" || status === "abgeschrieben";
  const pct = inv.total_chf > 0 ? Math.min(100, Math.round((paid / inv.total_chf) * 100)) : 0;

  return (
    <div className="fin-drawer-wrap" role="presentation" onClick={onClose}>
      <aside className="fin-drawer" role="dialog" aria-modal="true" aria-label={`Rechnung ${inv.number}`} onClick={(e) => e.stopPropagation()}>
        <header className="fin-drawer-head">
          <div>
            <p className="ap-eyebrow">Rechnung {inv.number}</p>
            <h2 className="fin-drawer-title">{inv.recipient_name}</h2>
            <span className={`ap-pill ap-pill--${STATUS_TONE[status]}`}>{STATUS_LABEL[status]}</span>
          </div>
          <button type="button" className="ap-icon-btn" aria-label="Schliessen" onClick={onClose}><IconClose size={18} /></button>
        </header>

        <div className="fin-drawer-sum">
          <div><span>Betrag</span><b>{chf(inv.total_chf)}</b></div>
          <div><span>Bezahlt</span><b>{chf(paid)}</b></div>
          <div><span>Rest</span><b className={rest > 0 && !closed ? "fin-err" : ""}>{chf(closed && status !== "bezahlt" ? 0 : rest)}</b></div>
        </div>
        <div className="fin-meter fin-meter--sm"><span className="fin-meter-fill" style={{ width: `${pct}%` }} /></div>
        <p className="ap-hint">Erstellt {dateCh(inv.issue_date)} · fällig {dateCh(inv.due_date)}{inv.member_id ? " · Gönner-Konto verknüpft" : ""}</p>

        {inv.items?.length ? (
          <ul className="fin-items">
            {inv.items.map((it, i) => (
              <li key={i}><span>{it.quantity} × {it.description}</span><b>{chf((Number(it.quantity) || 0) * (Number(it.unitPriceChf) || 0))}</b></li>
            ))}
          </ul>
        ) : null}

        {!closed ? (
          <>
            <div className="fin-actions">
              {inv.status === "entwurf" ? <button type="button" className="ap-btn ap-btn--dark ap-btn--sm" disabled={busy} onClick={() => act("versendet")}>Als versendet markieren</button> : null}
              <button type="button" className="ap-btn ap-btn--secondary ap-btn--sm" disabled={busy} onClick={() => act("erinnert")}>Erinnerung erfasst</button>
              <button type="button" className="ap-btn ap-btn--secondary ap-btn--sm" disabled={busy} onClick={() => act("gemahnt")}>Mahnung erfasst</button>
            </div>
            <form
              className="fin-payform"
              onSubmit={(e) => {
                e.preventDefault();
                act("zahlung", { amount, method, date });
              }}
            >
              <p className="fin-mini-title">Zahlung erfassen</p>
              <div className="fin-payrow">
                <input className="ap-input" id="inv-amount" inputMode="decimal" aria-label="Betrag CHF" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Betrag" />
                <select className="ap-select" id="inv-method" aria-label="Zahlungsart" value={method} onChange={(e) => setMethod(e.target.value)}>
                  {Object.entries(METHOD_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <input className="ap-input" id="inv-date" type="date" aria-label="Datum" value={date} onChange={(e) => setDate(e.target.value)} />
                <button type="submit" className="ap-btn ap-btn--primary ap-btn--sm" disabled={busy}>Verbuchen</button>
              </div>
              <p className="ap-hint">
                {inv.member_id
                  ? "Wird auch als Gönner-Zahlung verbucht (Matrix, Mitgliederliste, Budget)."
                  : "Wird als Einnahme im Budget verbucht."}
              </p>
            </form>
          </>
        ) : status !== "bezahlt" ? (
          <div className="fin-actions"><button type="button" className="ap-btn ap-btn--secondary ap-btn--sm" disabled={busy} onClick={() => act("wieder_offen")}>Wieder öffnen</button></div>
        ) : null}

        <div className="fin-notebox">
          <input className="ap-input" id="inv-note" placeholder="Notiz, z. B. «zahlt Ende Monat»" value={note} onChange={(e) => setNote(e.target.value)} />
          <button type="button" className="ap-btn ap-btn--ghost ap-btn--sm" disabled={busy || !note.trim()} onClick={() => act("notiz", { note })}>Notiz speichern</button>
        </div>

        <p className="fin-mini-title">Verlauf</p>
        <ol className="fin-timeline">
          {[...ev].reverse().map((e) => (
            <li key={e.id} className={`fin-tl--${e.kind}`}>
              <span className="fin-tl-dot" aria-hidden="true" />
              <div>
                <b>{EVENT_LABEL[e.kind]}{e.amount_chf != null && e.kind === "zahlung" ? ` · ${chf(e.amount_chf)}` : ""}</b>
                {e.note ? <p>{e.note}</p> : null}
              </div>
              <time>{dateCh(e.created_at)}</time>
            </li>
          ))}
        </ol>

        {!closed ? (
          confirmCancel ? (
            <div className="fin-confirm">
              <span>Rechnung {inv.number} wirklich stornieren?</span>
              <button type="button" className="ap-btn ap-btn--danger ap-btn--sm" disabled={busy} onClick={() => act("storniert", { note })}>Ja, stornieren</button>
              <button type="button" className="ap-btn ap-btn--ghost ap-btn--sm" onClick={() => setConfirmCancel(false)}>Abbrechen</button>
            </div>
          ) : (
            <button type="button" className="ap-btn ap-btn--danger-ghost ap-btn--sm fin-cancel" onClick={() => setConfirmCancel(true)}>Stornieren</button>
          )
        ) : null}
        {err ? <p className="ap-banner" role="alert">{err}</p> : null}
        {inv.member_id ? <Link href={`/admin/goenner/${inv.member_id}`} className="fin-link">Gönner-Konto öffnen</Link> : null}
      </aside>
    </div>
  );
}
