"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { IconDownload, IconSearch } from "@/components/admin/admin-icons";
import { CategoryTabs, categoryOf, dateCh, type CategoryFilter } from "@/components/admin/admin-ui";
import { AdminPageHeader } from "@/components/admin/ui/admin-page-header";
import { memberCategoryLabel } from "@/content/goennerMemberships";
import { GOENNER_FINANCE_START_YEAR } from "@/lib/goenner-finance";
import { downloadCsv, toCsv } from "@/lib/finance-ledger";
import type { FinanceData } from "@/lib/finance-load";

type SortKey = "name" | "total" | "last" | "now";

/** 1000 → «1’000», Rappen nur wenn nötig */
function amount(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  const [int, dec] = Math.abs(rounded).toFixed(2).split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, "’");
  return `${rounded < 0 ? "-" : ""}${grouped}${dec === "00" ? "" : `.${dec}`}`;
}

/** 12’400 → «12.4k», für enge Balkenbeschriftungen */
function compact(n: number): string {
  if (n >= 10000) return `${Math.round(n / 1000)}k`;
  if (n >= 1000) return `${(Math.round(n / 100) / 10).toString().replace(/\.0$/, "")}k`;
  return String(Math.round(n));
}

function initials(name: string): string {
  const parts = name.replace(/[&+]/g, " ").trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/** Kleiner Verlauf je Kontakt über alle Saisons */
function Spark({ values, max }: { values: number[]; max: number }) {
  const w = 72;
  const h = 22;
  const step = values.length > 1 ? w / (values.length - 1) : w;
  const pts = values.map((v, i) => [i * step, h - 2 - (max > 0 ? (v / max) * (h - 4) : 0)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${w},${h} L0,${h} Z`;
  const last = pts[pts.length - 1];
  return (
    <svg className="pm-spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path d={area} className="pm-spark-area" />
      <path d={line} className="pm-spark-line" />
      {last ? <circle cx={last[0]} cy={last[1]} r="2.4" className="pm-spark-dot" /> : null}
    </svg>
  );
}

/**
 * Zahlungen pro Kontakt: pro Saison der bezahlte Betrag als Farbfeld (je kräftiger, desto mehr),
 * dazu Verlauf und Total. Bewusst ohne Status und Soll; die stehen in der Gesamtübersicht.
 * Eine Zahlung zählt für die Saison, für die sie gilt (z. B. im Dezember für das Folgejahr bezahlt).
 */
export function FinanceMatrix({ data }: { data: FinanceData }) {
  const current = new Date().getFullYear();
  const lastYear = Math.max(current, ...data.payments.map((p) => p.year));
  const years = Array.from({ length: lastYear - GOENNER_FINANCE_START_YEAR + 1 }, (_, i) => GOENNER_FINANCE_START_YEAR + i);

  const [cat, setCat] = useState<CategoryFilter>("all");
  const [q, setQ] = useState("");
  const [onlyActive, setOnlyActive] = useState(true);
  const [onlyPaying, setOnlyPaying] = useState(true);
  const [sort, setSort] = useState<SortKey>("total");
  const wrapRef = useRef<HTMLDivElement | null>(null);

  // Schmale Bildschirme: gleich die neuesten Saisons und das Total zeigen (Name bleibt links stehen)
  useEffect(() => {
    const el = wrapRef.current;
    if (el && el.scrollWidth > el.clientWidth) el.scrollLeft = el.scrollWidth;
  }, []);

  const all = useMemo(() => {
    const byMember = new Map<string, Map<number, number>>();
    const last = new Map<string, string>();
    for (const p of data.payments) {
      const m = byMember.get(p.member_id) ?? new Map<number, number>();
      m.set(p.year, (m.get(p.year) ?? 0) + Number(p.amount_chf || 0));
      byMember.set(p.member_id, m);
      if (!last.has(p.member_id) || p.paid_on > (last.get(p.member_id) ?? "")) last.set(p.member_id, p.paid_on);
    }
    return data.members.map((member) => {
      const perYear = byMember.get(member.id) ?? new Map<number, number>();
      const total = [...perYear.values()].reduce((s, v) => s + v, 0);
      return { member, category: categoryOf(member), perYear, total, lastPaid: last.get(member.id) ?? null };
    });
  }, [data]);

  const base = all.filter((r) => (onlyActive ? r.member.active : true)).filter((r) => (onlyPaying ? r.total > 0 : true));
  const counts: Record<CategoryFilter, number> = {
    all: base.length,
    goenner: base.filter((r) => r.category === "goenner").length,
    sponsor: base.filter((r) => r.category === "sponsor").length,
    partner: base.filter((r) => r.category === "partner").length,
  };
  const needle = q.trim().toLowerCase();
  const rows = base
    .filter((r) => cat === "all" || r.category === cat)
    .filter((r) => !needle || `${r.member.name} ${r.member.organization ?? ""} ${r.member.customer_no ?? ""}`.toLowerCase().includes(needle))
    .sort((a, b) =>
      sort === "total"
        ? b.total - a.total
        : sort === "now"
          ? (b.perYear.get(current) ?? 0) - (a.perYear.get(current) ?? 0) || b.total - a.total
          : sort === "last"
            ? (b.lastPaid ?? "").localeCompare(a.lastPaid ?? "")
            : a.member.name.localeCompare(b.member.name, "de-CH"),
    );

  const yearSums = years.map((y) => rows.reduce((s, r) => s + (r.perYear.get(y) ?? 0), 0));
  const yearPayers = years.map((y) => rows.filter((r) => (r.perYear.get(y) ?? 0) > 0).length);
  const maxYear = Math.max(1, ...yearSums);
  const sumTotal = rows.reduce((s, r) => s + r.total, 0);
  // Farbstärke: Wurzel-Skala, damit kleine Beiträge sichtbar bleiben und grosse nicht alles überstrahlen
  const maxCell = Math.max(1, ...rows.flatMap((r) => [...r.perYear.values()]));
  const intensity = (v: number) => (v > 0 ? 0.1 + 0.8 * Math.sqrt(v / maxCell) : 0);
  const nowIdx = years.indexOf(current);
  const prevSum = nowIdx > 0 ? yearSums[nowIdx - 1] : 0;
  const trend = prevSum > 0 && nowIdx >= 0 ? Math.round(((yearSums[nowIdx] - prevSum) / prevSum) * 100) : null;
  const payersNow = nowIdx >= 0 ? yearPayers[nowIdx] : 0;

  function exportCsv() {
    downloadCsv(
      `zahlungen-pro-kontakt-${current}.csv`,
      toCsv(
        ["Kundennummer", "Name", "Organisation", "Kategorie", ...years.map(String), "Total", "Letzte Zahlung"],
        rows.map((r) => [
          r.member.customer_no ?? "",
          r.member.name,
          r.member.organization ?? "",
          memberCategoryLabel(r.category),
          ...years.map((y) => (r.perYear.get(y) ?? 0).toFixed(2)),
          r.total.toFixed(2),
          r.lastPaid ? dateCh(r.lastPaid) : "",
        ]),
      ),
    );
  }

  return (
    <div className="ap-page fin-page pm-page ap-stagger">
      <AdminPageHeader
        eyebrow="Finanzen"
        title="Zahlungen pro Kontakt"
        description={`Was jeder Kontakt seit ${GOENNER_FINANCE_START_YEAR} pro Saison bezahlt hat. Je kräftiger das Feld, desto höher der Betrag.`}
        actions={
          <button type="button" className="ap-btn ap-btn--secondary" onClick={exportCsv}>
            <IconDownload size={16} /> CSV
          </button>
        }
      />

      {/* Überblick: Total und Saisons als Säulen */}
      <section className="ap-card pm-hero" aria-label="Überblick">
        <div className="pm-hero-main">
          <p className="pm-hero-label">Total seit {GOENNER_FINANCE_START_YEAR}</p>
          <p className="pm-hero-num">
            <span className="pm-hero-cur">CHF</span> {amount(Math.round(sumTotal))}
          </p>
          <dl className="pm-hero-facts">
            <div>
              <dt>Saison {current}</dt>
              <dd>
                CHF {amount(Math.round(nowIdx >= 0 ? yearSums[nowIdx] : 0))}
                {trend != null ? <span className={`pm-trend ${trend >= 0 ? "is-up" : "is-down"}`}>{trend >= 0 ? "+" : ""}{trend} %</span> : null}
              </dd>
            </div>
            <div>
              <dt>Zahlende {current}</dt>
              <dd>{payersNow}</dd>
            </div>
            <div>
              <dt>Ø pro Kontakt</dt>
              <dd>CHF {amount(Math.round(payersNow ? (nowIdx >= 0 ? yearSums[nowIdx] : 0) / payersNow : 0))}</dd>
            </div>
          </dl>
        </div>
        <div className="pm-cols" role="img" aria-label={`Bezahlt pro Saison: ${years.map((y, i) => `${y} CHF ${amount(Math.round(yearSums[i]))}`).join(", ")}`}>
          {years.map((y, i) => (
            <div key={y} className={`pm-col${y === current ? " is-now" : ""}${y > current ? " is-next" : ""}`} style={{ "--i": i } as React.CSSProperties}>
              <span className="pm-col-val">{compact(yearSums[i])}</span>
              <span className="pm-col-bar">
                <i style={{ height: `${Math.max(2, (yearSums[i] / maxYear) * 100)}%` }} />
              </span>
              <span className="pm-col-year">{y}</span>
              <span className="pm-col-n">{yearPayers[i]} Kont.</span>
            </div>
          ))}
        </div>
      </section>

      <section className="ap-card fin-filters">
        <CategoryTabs value={cat} counts={counts} onChange={setCat} />
        <div className="fin-filter-row">
          <label className="fin-search">
            <IconSearch size={16} />
            <input className="ap-input" type="search" id="fin-matrix-q" placeholder="Name, Firma, Kundennummer" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <label className="fin-check">
            <input type="checkbox" checked={onlyActive} onChange={(e) => setOnlyActive(e.target.checked)} /> nur aktive
          </label>
          <label className="fin-check">
            <input type="checkbox" checked={onlyPaying} onChange={(e) => setOnlyPaying(e.target.checked)} /> nur mit Zahlungen
          </label>
          <label className="fin-check">
            Sortieren
            <select className="ap-select" id="fin-matrix-sort" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              <option value="total">Total</option>
              <option value="now">Saison {current}</option>
              <option value="name">Name</option>
              <option value="last">Letzte Zahlung</option>
            </select>
          </label>
        </div>
      </section>

      <section className="ap-card ap-card--flush pm-card">
        <div className="pm-legend" aria-hidden="true">
          <span>weniger</span>
          <i className="pm-legend-scale" />
          <span>mehr</span>
          <span className="pm-legend-max">höchster Beitrag CHF {amount(maxCell)}</span>
        </div>
        <div className="ap-table-wrap pm-wrap" ref={wrapRef}>
          <table className="ap-table pm-table">
            <thead>
              <tr>
                <th scope="col" className="pm-name">Kontakt</th>
                {years.map((y) => (
                  <th key={y} scope="col" className={`ap-num pm-yh${y === current ? " is-now" : ""}`}>
                    {y}
                  </th>
                ))}
                <th scope="col" className="pm-spark-h">Verlauf</th>
                <th scope="col" className="ap-num pm-total">Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr className="ap-empty-row">
                  <td colSpan={years.length + 3}>
                    <p className="ap-hint">Keine Kontakte für diese Auswahl.</p>
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const values = years.map((y) => r.perYear.get(y) ?? 0);
                  return (
                    <tr key={r.member.id} className={r.member.active ? "" : "is-inactive"}>
                      <td className="pm-name">
                        <Link href={`/admin/goenner/${r.member.id}`} className="pm-who">
                          <span className={`pm-avatar pm-avatar--${r.category}`} aria-hidden="true">
                            {initials(r.member.name)}
                          </span>
                          <span className="pm-who-text">
                            <span className="pm-who-name">{r.member.name}</span>
                            <span className="pm-who-sub">
                              {r.member.organization ? `${r.member.organization} · ` : ""}
                              {r.lastPaid ? `zuletzt ${dateCh(r.lastPaid)}` : "noch keine Zahlung"}
                            </span>
                          </span>
                        </Link>
                      </td>
                      {years.map((y, i) => {
                        const v = values[i];
                        const a = intensity(v);
                        return (
                          <td key={y} className={`pm-cell${y === current ? " is-now" : ""}`}>
                            {v > 0 ? (
                              <span
                                className={`pm-chip${a > 0.5 ? " is-strong" : ""}`}
                                style={{ "--a": a.toFixed(3) } as React.CSSProperties}
                                title={`${r.member.name} · Saison ${y}: CHF ${amount(v)}`}
                              >
                                {amount(Math.round(v))}
                              </span>
                            ) : (
                              <span className="pm-empty" aria-label="keine Zahlung" />
                            )}
                          </td>
                        );
                      })}
                      <td className="pm-spark-c">
                        <Spark values={values} max={Math.max(...values, 1)} />
                      </td>
                      <td className="ap-num pm-total" title={`CHF ${amount(r.total)}`}>
                        {amount(Math.round(r.total))}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className="pm-name">
                  {rows.length} Kontakte
                </th>
                {years.map((y, i) => (
                  <th key={y} className={`ap-num pm-sum${y === current ? " is-now" : ""}`}>
                    {amount(Math.round(yearSums[i]))}
                  </th>
                ))}
                <th />
                <th className="ap-num pm-total">{amount(Math.round(sumTotal))}</th>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
      <p className="ap-hint">Beträge in CHF. Eine Zahlung steht in der Saison, für die sie gilt, auch wenn sie im Dezember davor bezahlt wurde.</p>
    </div>
  );
}
