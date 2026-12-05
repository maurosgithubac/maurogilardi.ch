"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { IconDownload, IconSearch } from "@/components/admin/admin-icons";
import { categoryOf, chf, chfCompact, dateCh } from "@/components/admin/admin-ui";
import { AdminPageHeader } from "@/components/admin/ui/admin-page-header";
import { METHOD_LABEL, downloadCsv, financeYears, toCsv } from "@/lib/finance-ledger";
import type { FinanceData } from "@/lib/finance-load";
import { prizeKindOf } from "@/lib/prize-money";

type Kind = "all" | "beitrag" | "preisgeld";
type Entry = { id: string; date: string; year: number; who: string; href: string | null; kind: "beitrag" | "preisgeld"; source: string; method: string; amount: number; note: string };

const CAT_LABEL = { goenner: "Gönner", sponsor: "Sponsor", partner: "Partner" } as const;
const PAGE = 60;

export function FinancePayments({ data }: { data: FinanceData }) {
  const years = financeYears();
  const [year, setYear] = useState<number | "all">(years[years.length - 1]);
  const [kind, setKind] = useState<Kind>("all");
  const [method, setMethod] = useState<string>("all");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(PAGE);

  const entries = useMemo<Entry[]>(() => {
    const members = new Map(data.members.map((m) => [m.id, m]));
    const pay: Entry[] = data.payments.map((p) => {
      const m = members.get(p.member_id);
      return {
        id: p.id,
        date: p.paid_on,
        year: p.year,
        who: m?.name ?? "Unbekannt",
        href: m ? `/admin/goenner/${m.id}` : null,
        kind: "beitrag",
        source: m ? CAT_LABEL[categoryOf(m)] : "Gönner",
        method: p.method,
        amount: Number(p.amount_chf),
        note: p.note ?? "",
      };
    });
    const prize: Entry[] = data.prizes.map((r) => ({
      id: r.id,
      date: r.event_date,
      year: r.year,
      who: r.tournament,
      href: "/admin/preisgelder",
      kind: "preisgeld",
      source: prizeKindOf(r) === "proam" ? "ProAm" : `Preisgeld${r.placement ? ` · ${r.placement}` : ""}`,
      method: "bank",
      amount: Number(r.amount_chf),
      note: r.tour ?? "",
    }));
    return [...pay, ...prize].sort((a, b) => b.date.localeCompare(a.date));
  }, [data]);

  const needle = q.trim().toLowerCase();
  const shown = entries
    .filter((e) => year === "all" || e.year === year)
    .filter((e) => kind === "all" || e.kind === kind)
    .filter((e) => method === "all" || (e.kind === "beitrag" && e.method === method))
    .filter((e) => !needle || `${e.who} ${e.note} ${e.source}`.toLowerCase().includes(needle) || String(e.amount).includes(needle));
  const total = shown.reduce((s, e) => s + e.amount, 0);
  const beitraege = shown.filter((e) => e.kind === "beitrag").reduce((s, e) => s + e.amount, 0);

  function exportCsv() {
    const csv = toCsv(
      ["Datum", "Jahr", "Art", "Von", "Quelle", "Zahlungsart", "Betrag CHF", "Notiz"],
      shown.map((e) => [dateCh(e.date), e.year, e.kind === "beitrag" ? "Beitrag" : "Preisgeld", e.who, e.source, e.kind === "beitrag" ? (METHOD_LABEL[e.method] ?? e.method) : "", e.amount.toFixed(2), e.note]),
    );
    downloadCsv(`zahlungen-${year === "all" ? "alle" : year}.csv`, csv);
  }

  return (
    <div className="ap-page fin-page ap-stagger">
      <AdminPageHeader
        eyebrow="Finanzen"
        title="Zahlungseingänge"
        description="Alle Beiträge und Preisgelder in einer Liste. Filtern, suchen und für die Treuhand exportieren."
        actions={
          <button type="button" className="ap-btn ap-btn--secondary" onClick={exportCsv}>
            <IconDownload size={16} /> CSV ({shown.length})
          </button>
        }
      />

      <section className="ap-card fin-filters">
        <div className="fin-filter-row">
          <select className="ap-select" id="fin-pay-year" aria-label="Jahr" value={String(year)} onChange={(e) => { setYear(e.target.value === "all" ? "all" : Number(e.target.value)); setLimit(PAGE); }}>
            <option value="all">Alle Jahre</option>
            {[...years].reverse().map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <div className="ap-segment" role="group" aria-label="Art">
            {([["all", "Alle"], ["beitrag", "Beiträge"], ["preisgeld", "Preisgelder"]] as [Kind, string][]).map(([id, label]) => (
              <button key={id} type="button" className="ap-segment-btn" aria-pressed={kind === id} onClick={() => setKind(id)}>{label}</button>
            ))}
          </div>
          <select className="ap-select" id="fin-pay-method" aria-label="Zahlungsart" value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="all">Jede Zahlungsart</option>
            {Object.entries(METHOD_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <label className="fin-search">
            <IconSearch size={16} />
            <input className="ap-input" type="search" id="fin-pay-q" placeholder="Name, Turnier, Notiz, Betrag" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>
        <dl className="fin-sumline">
          <div><dt>Total</dt><dd>{chfCompact(Math.round(total * 100) / 100)}</dd></div>
          <div><dt>Beiträge</dt><dd>{chfCompact(Math.round(beitraege * 100) / 100)}</dd></div>
          <div><dt>Preisgelder</dt><dd>{chfCompact(Math.round((total - beitraege) * 100) / 100)}</dd></div>
          <div><dt>Buchungen</dt><dd>{shown.length}</dd></div>
        </dl>
      </section>

      <section className="ap-card ap-card--flush">
        <div className="ap-table-wrap">
          <table className="ap-table fin-table">
            <thead>
              <tr><th>Datum</th><th>Von</th><th>Quelle</th><th>Art</th><th className="ap-num">Betrag</th><th>Notiz</th></tr>
            </thead>
            <tbody>
              {shown.length === 0 ? (
                <tr className="ap-empty-row"><td colSpan={6}><p className="ap-hint">Keine Zahlungen für diesen Filter.</p></td></tr>
              ) : (
                shown.slice(0, limit).map((e) => (
                  <tr key={`${e.kind}-${e.id}`}>
                    <td className="fin-nowrap">{dateCh(e.date)}</td>
                    <td>{e.href ? <Link href={e.href} className="ap-row-title">{e.who}</Link> : e.who}</td>
                    <td><span className={`ap-pill ap-pill--${e.kind === "preisgeld" ? "red" : "muted"}`}>{e.source}</span></td>
                    <td>{e.kind === "beitrag" ? (METHOD_LABEL[e.method] ?? e.method) : "—"}</td>
                    <td className="ap-num fin-strong">{chf(e.amount)}</td>
                    <td className="fin-note">{e.note}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {shown.length > limit ? (
          <div className="fin-more">
            <button type="button" className="ap-btn ap-btn--ghost" onClick={() => setLimit((l) => l + PAGE)}>
              Weitere {Math.min(PAGE, shown.length - limit)} von {shown.length - limit} zeigen
            </button>
          </div>
        ) : null}
      </section>
    </div>
  );
}
