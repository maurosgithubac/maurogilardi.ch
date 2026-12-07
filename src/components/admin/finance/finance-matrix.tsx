"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { IconDownload, IconSearch } from "@/components/admin/admin-icons";
import { CategoryTabs, chf, chfCompact, dateCh, type CategoryFilter } from "@/components/admin/admin-ui";
import { AdminPageHeader } from "@/components/admin/ui/admin-page-header";
import { adminMembershipOptions } from "@/content/goennerMemberships";
import {
  STATE_LABEL,
  buildLedger,
  downloadCsv,
  financeYears,
  summarizeYears,
  toCsv,
  type CellState,
  type LedgerRow,
} from "@/lib/finance-ledger";
import type { FinanceData } from "@/lib/finance-load";

export type MatrixStatus = "all" | "open" | "arrears" | "paid";
type SortKey = "name" | "total" | "open";

const tierTitle = (id: string) => adminMembershipOptions.find((o) => o.id === id)?.title ?? id;
const short = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(Math.round(n)));
const LEGEND: CellState[] = ["paid", "partial", "open", "arrears", "extra", "none"];

export function FinanceMatrix({ data, initialStatus }: { data: FinanceData; initialStatus: MatrixStatus }) {
  const years = financeYears();
  const current = years[years.length - 1];
  const [cat, setCat] = useState<CategoryFilter>("all");
  const [status, setStatus] = useState<MatrixStatus>(initialStatus);
  const [q, setQ] = useState("");
  const [onlyActive, setOnlyActive] = useState(true);
  const [sort, setSort] = useState<SortKey>("name");

  const ledger = useMemo(() => buildLedger(data.members, data.payments, new Map(data.invoices)), [data]);

  const base = ledger.filter((r) => (onlyActive ? r.member.active : true));
  const byStatus = (r: LedgerRow) => {
    const now = r.cells.find((c) => c.year === current);
    if (status === "open") return Boolean(now && (now.state === "open" || now.state === "partial"));
    if (status === "arrears") return r.arrears > 0;
    if (status === "paid") return Boolean(now && now.state === "paid");
    return true;
  };
  const counts: Record<CategoryFilter, number> = {
    all: base.length,
    goenner: base.filter((r) => r.category === "goenner").length,
    sponsor: base.filter((r) => r.category === "sponsor").length,
    partner: base.filter((r) => r.category === "partner").length,
  };
  const needle = q.trim().toLowerCase();
  const rows = base
    .filter((r) => cat === "all" || r.category === cat)
    .filter(byStatus)
    .filter((r) => !needle || `${r.member.name} ${r.member.organization ?? ""} ${r.member.email ?? ""}`.toLowerCase().includes(needle))
    .sort((a, b) =>
      sort === "total" ? b.total - a.total : sort === "open" ? b.openNow + b.arrears - (a.openNow + a.arrears) : a.member.name.localeCompare(b.member.name, "de-CH"),
    );
  const totals = summarizeYears(rows);
  const sumTotal = rows.reduce((s, r) => s + r.total, 0);

  function exportCsv() {
    const head = ["Name", "Organisation", "Kategorie", "Stufe", ...years.flatMap((y) => [`Soll ${y}`, `Ist ${y}`, `Status ${y}`]), "Total", "Rückstand"];
    const body = rows.map((r) => [
      r.member.name,
      r.member.organization ?? "",
      r.category,
      tierTitle(r.member.membership_id),
      ...r.cells.flatMap((c) => [c.soll.toFixed(2), c.ist.toFixed(2), STATE_LABEL[c.state]]),
      r.total.toFixed(2),
      r.arrears.toFixed(2),
    ]);
    downloadCsv(`goenner-matrix-${current}.csv`, toCsv(head, body));
  }

  return (
    <div className="ap-page fin-page ap-stagger">
      <AdminPageHeader
        eyebrow="Finanzen"
        title="Gönner-Matrix"
        description={`Jeder Kontakt eine Zeile, jedes Jahr ein Feld: wer wann wie viel bezahlt hat, seit ${years[0]}.`}
        actions={
          <button type="button" className="ap-btn ap-btn--secondary" onClick={exportCsv}>
            <IconDownload size={16} /> CSV
          </button>
        }
      />

      <section className="ap-card fin-filters">
        <CategoryTabs value={cat} counts={counts} onChange={setCat} />
        <div className="fin-filter-row">
          <div className="ap-segment" role="group" aria-label={`Status ${current}`}>
            {([
              ["all", "Alle"],
              ["open", `Offen ${current}`],
              ["arrears", "Rückstand"],
              ["paid", `Bezahlt ${current}`],
            ] as [MatrixStatus, string][]).map(([id, label]) => (
              <button key={id} type="button" className="ap-segment-btn" aria-pressed={status === id} onClick={() => setStatus(id)}>
                {label}
              </button>
            ))}
          </div>
          <label className="fin-search">
            <IconSearch size={16} />
            <input className="ap-input" type="search" id="fin-matrix-q" placeholder="Name, Firma, E-Mail" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <label className="fin-check">
            <input type="checkbox" id="fin-matrix-active" checked={onlyActive} onChange={(e) => setOnlyActive(e.target.checked)} /> nur aktive
          </label>
          <label className="fin-check">
            Sortieren
            <select className="ap-select" id="fin-matrix-sort" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              <option value="name">Name</option>
              <option value="total">Total bezahlt</option>
              <option value="open">Offen + Rückstand</option>
            </select>
          </label>
        </div>
        <ul className="fin-matrix-legend">
          {LEGEND.map((s) => (
            <li key={s}><i className={`fin-cell fin-cell--${s}`} />{STATE_LABEL[s]}</li>
          ))}
        </ul>
      </section>

      <section className="ap-card ap-card--flush">
        <div className="ap-table-wrap fin-matrix-wrap">
          <table className="ap-table fin-matrix" style={{ "--yrs": years.length } as React.CSSProperties}>
            <thead>
              <tr>
                <th>Kontakt</th>
                {years.map((y) => <th key={y} className="fin-mx-year">{y}</th>)}
                <th className="ap-num">Total</th>
                <th className="ap-num">Offen</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr className="ap-empty-row"><td colSpan={years.length + 3}><p className="ap-hint">Keine Kontakte für diesen Filter.</p></td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.member.id} className={r.member.active ? "" : "is-inactive"}>
                    <td className="fin-mx-name">
                      <Link href={`/admin/goenner/${r.member.id}`} className="ap-row-title">{r.member.name}</Link>
                      <span className="ap-row-sub">{tierTitle(r.member.membership_id)}{r.lastPaid ? ` · zuletzt ${dateCh(r.lastPaid)}` : ""}</span>
                    </td>
                    {r.cells.map((c) => (
                      <td key={c.year} className="fin-mx-td" data-year={c.year}>
                        <span
                          className={`fin-cell fin-cell--${c.state}`}
                          title={`${c.year}: ${STATE_LABEL[c.state]} · Soll ${chf(c.soll)} · bezahlt ${chf(c.ist)}${c.count > 1 ? ` in ${c.count} Zahlungen` : ""}`}
                        >
                          {c.ist > 0 ? short(c.ist) : c.soll > 0 ? "–" : ""}
                        </span>
                      </td>
                    ))}
                    <td className="ap-num fin-mx-total" data-label="Total">{chfCompact(r.total)}</td>
                    <td data-label="Offen" className={`ap-num fin-mx-open${r.openNow + r.arrears > 0 ? " fin-strong fin-err" : ""}`}>{r.openNow + r.arrears > 0 ? chfCompact(r.openNow + r.arrears) : "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr>
                <th>{rows.length} Kontakte</th>
                {totals.map((t) => (
                  <th key={t.year} className="fin-mx-year">
                    <span className="fin-mx-sum">{chfCompact(Math.round(t.ist))}</span>
                    <span className="fin-mx-pct">{t.soll > 0 ? `${Math.round((t.ist / t.soll) * 100)} %` : ""}</span>
                  </th>
                ))}
                <th className="ap-num">{chfCompact(sumTotal)}</th>
                <th className="ap-num">{chfCompact(rows.reduce((s, r) => s + r.openNow + r.arrears, 0))}</th>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
      <p className="ap-hint">Soll = vereinbarter Jahresbeitrag (sonst Preis der Stufe) ab Eintrittsjahr. Fehlt das Eintrittsdatum, zählt das Jahr der ersten Zahlung. Sachleistungen haben kein Soll.</p>
    </div>
  );
}
