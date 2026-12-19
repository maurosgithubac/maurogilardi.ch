"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { IconArrowRight, IconClock, IconCopy, IconDownload, IconPlus, IconTrophy, IconUsers } from "@/components/admin/admin-icons";
import { AreaChart } from "@/components/admin/dash-charts";
import { CategoryTabs, chf, chfCompact, dateCh, type CategoryFilter } from "@/components/admin/admin-ui";
import { CountUp } from "@/components/admin/ui/count-up";
import { AdminPageHeader } from "@/components/admin/ui/admin-page-header";
import { adminMembershipOptions } from "@/content/goennerMemberships";
import {
  METHOD_LABEL,
  buildLedger,
  daysSince,
  financeYears,
  incomeSources,
  invoiceStage,
  monthFlow,
  summarizeYears,
  type LedgerRow,
} from "@/lib/finance-ledger";
import type { FinanceData } from "@/lib/finance-load";

const MONTHS = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
const tierTitle = (id: string) => adminMembershipOptions.find((o) => o.id === id)?.title ?? id;
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const stagger = (n: number) => ({ "--i": n }) as React.CSSProperties;

/** Betrag ohne «CHF» (steht im Spaltenkopf), gerundet: 13000 → «13’000» */
function plain(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "’");
}

export function FinanceCockpit({ data, year }: { data: FinanceData; year: number }) {
  const current = new Date().getFullYear();
  const years = financeYears();
  const [cat, setCat] = useState<CategoryFilter>("all");

  const ledger = useMemo(() => buildLedger(data.members, data.payments, new Map(data.invoices), new Date(), data.changes), [data]);
  const summary = useMemo(() => summarizeYears(ledger), [ledger]);
  const ys = summary.find((s) => s.year === year) ?? { year, soll: 0, ist: 0, paidCount: 0, owingCount: 0 };
  const flow = useMemo(() => monthFlow(year, data.payments, data.prizes, data.budget), [year, data]);
  const sources = useMemo(() => incomeSources(year, ledger, data.payments, data.prizes), [year, ledger, data]);

  const income = flow.reduce((s, m) => s + m.income, 0);
  const expense = flow.reduce((s, m) => s + m.expense, 0);
  const prev = summary.find((s) => s.year === year - 1);
  const openYear = Math.max(0, ys.soll - Math.min(ys.ist, ys.soll));
  const arrears = ledger.reduce((s, r) => s + r.arrears, 0);

  // Offene Posten des gewählten Jahres
  const open = ledger
    .map((r) => ({ r, c: r.cells.find((c) => c.year === year) }))
    .filter((x): x is { r: LedgerRow; c: NonNullable<typeof x.c> } => Boolean(x.c && x.c.soll - x.c.ist > 0.005))
    .sort((a, b) => b.c.soll - b.c.ist - (a.c.soll - a.c.ist));
  const counts: Record<CategoryFilter, number> = {
    all: open.length,
    goenner: open.filter((x) => x.r.category === "goenner").length,
    sponsor: open.filter((x) => x.r.category === "sponsor").length,
    partner: open.filter((x) => x.r.category === "partner").length,
  };
  const openShown = cat === "all" ? open : open.filter((x) => x.r.category === cat);
  const backlog = ledger.filter((r) => r.arrears > 0).sort((a, b) => b.arrears - a.arrears);

  const names = new Map(data.members.map((m) => [m.id, m.name]));
  const recent = data.payments.slice(0, 8);
  const methods = Object.entries(
    data.payments.filter((p) => p.year === year).reduce<Record<string, number>>((acc, p) => {
      acc[p.method] = (acc[p.method] ?? 0) + Number(p.amount_chf);
      return acc;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);
  const methodTotal = methods.reduce((s, [, v]) => s + v, 0);

  const flowMax = Math.max(1, ...flow.map((m) => Math.max(m.income, m.expense)));
  const srcMax = Math.max(1, ...sources.map((s) => s.amount));
  const histMax = Math.max(1, ...summary.map((s) => Math.max(s.soll, s.ist)));
  const thisMonth = year === current ? new Date().getMonth() : 11;

  // Trend: Einnahmen kumuliert, gewähltes Jahr gegen Vorjahr, dazu kumulierte Ausgaben
  const prevFlow = useMemo(() => monthFlow(year - 1, data.payments, data.prizes, data.budget), [year, data]);
  const cum = (arr: number[]) => arr.reduce<number[]>((acc, v, i) => [...acc, (acc[i - 1] ?? 0) + v], []);
  const trendNow = cum(flow.map((m) => m.income));
  const trendPrev = cum(prevFlow.map((m) => m.income));
  const trendOut = cum(flow.map((m) => m.expense));

  // Kategorien und Stufen: wer, wie viele, wie viel Soll und bezahlt
  const groups = useMemo(() => {
    const map = new Map<string, { key: string; cat: string; tier: string; count: number; soll: number; ist: number }>();
    for (const r of ledger) {
      const c = r.cells.find((x) => x.year === year);
      if (!c || (!r.member.active && c.ist === 0)) continue;
      const key = `${r.category}|${r.member.membership_id}`;
      const g = map.get(key) ?? { key, cat: r.category, tier: tierTitle(r.member.membership_id), count: 0, soll: 0, ist: 0 };
      g.count += 1;
      g.soll += c.soll;
      g.ist += c.ist;
      map.set(key, g);
    }
    const order = { goenner: 0, sponsor: 1, partner: 2 } as Record<string, number>;
    return [...map.values()].sort((a, b) => order[a.cat] - order[b.cat] || b.ist - a.ist);
  }, [ledger, year]);
  const CAT = { goenner: "Gönner", sponsor: "Sponsoren", partner: "Partner" } as Record<string, string>;
  const inv = data.invoiceSummary;

  return (
    <div className="ap-page fin-page ap-stagger">
      <AdminPageHeader
        eyebrow="Finanzen"
        title={`Gönnerjahr ${year}`}
        description="Soll und Ist aller Beiträge, offene Posten, Geldfluss und Zahlungen auf einen Blick."
        actions={
          <>
            <div className="ap-segment" role="group" aria-label="Jahr wählen">
              {[...years].reverse().map((y) => (
                <Link key={y} href={y === current ? "/admin/finanzen" : `/admin/finanzen?year=${y}`} className="ap-segment-btn" aria-pressed={y === year}>
                  {y}
                </Link>
              ))}
            </div>
            <Link href="/admin/rechnungen" className="ap-btn ap-btn--primary">
              <IconCopy size={16} /> Rechnung
            </Link>
          </>
        }
      />

      {data.error ? <div className="ap-banner">Daten konnten nicht vollständig geladen werden: {data.error}</div> : null}

      {/* Hero: Soll und Ist */}
      <section className="ap-card fin-hero" >
        <div className="fin-hero-main">
          <p className="fin-hero-label">Eingegangen {year}</p>
          <p className="fin-hero-num">
            <CountUp value={Math.min(ys.ist, ys.soll || ys.ist)} format={(n) => chfCompact(Math.round(n))} />
            <span> von {chfCompact(ys.soll)}</span>
          </p>
          <div className="fin-meter" aria-label={`${pct(ys.ist, ys.soll)} % des Solls bezahlt`}>
            <span className="fin-meter-fill" style={{ width: `${Math.min(100, pct(ys.ist, ys.soll))}%` }} />
            {year === current ? <span className="fin-meter-mark" style={{ left: `${Math.round(((thisMonth + 0.5) / 12) * 100)}%` }} title="Heute im Jahr" /> : null}
          </div>
          <p className="fin-hero-sub">
            {pct(ys.ist, ys.soll)} % bezahlt · {ys.paidCount} von {ys.owingCount} Kontakten vollständig
            {prev && prev.ist > 0 ? (
              <>
                {" "}· Vorjahr {chfCompact(prev.ist)} (
                <b className={ys.ist >= prev.ist ? "fin-up" : "fin-down"}>
                  {ys.ist >= prev.ist ? "+" : "−"}
                  {Math.abs(pct(ys.ist - prev.ist, prev.ist))} %
                </b>
                )
              </>
            ) : null}
          </p>
        </div>
        <dl className="fin-kpis">
          <div>
            <dt>Offen {year}</dt>
            <dd className={openYear > 0 ? "fin-warn" : ""}>{chfCompact(openYear)}</dd>
            <span>{open.length} Kontakte</span>
          </div>
          <div>
            <dt>Möglicher Rückstand</dt>
            <dd className={arrears > 0 ? "fin-err" : ""}>{chfCompact(arrears)}</dd>
            <span>{backlog.length} Kontakte</span>
          </div>
          <div>
            <dt>Einnahmen total</dt>
            <dd>{chfCompact(Math.round(income))}</dd>
            <span>inkl. Preisgelder</span>
          </div>
          <div>
            <dt>Ergebnis</dt>
            <dd className={income - expense >= 0 ? "fin-up" : "fin-err"}>{chfCompact(Math.round(income - expense))}</dd>
            <span>nach {chfCompact(Math.round(expense))} Ausgaben</span>
          </div>
        </dl>
      </section>

      {/* Kurzbefehle */}
      <nav className="fin-shortcuts" aria-label="Kurzbefehle Finanzen">
        <Link href="/admin/rechnungen" className="is-primary"><IconCopy size={18} /><span>Rechnung erstellen</span></Link>
        <Link href="/admin/finanzen/rechnungsverlauf">
          <IconClock size={18} />
          <span>Rechnungsverlauf</span>
          {inv ? <em className={inv.overdueCount ? "is-alert" : ""}>{inv.overdueCount ? `${inv.overdueCount} überfällig` : `${inv.openCount} offen`}</em> : <em>einrichten</em>}
        </Link>
        <Link href="/admin/finanzen/kontakte"><IconUsers size={18} /><span>Zahlung erfassen</span></Link>
        <Link href="/admin/budget"><IconPlus size={18} /><span>Ausgabe</span></Link>
        <Link href="/admin/preisgelder"><IconTrophy size={18} /><span>Preisgeld</span></Link>
        <Link href="/admin/finanzen/zahlungen"><IconDownload size={18} /><span>Export</span></Link>
      </nav>

      <div className="fin-grid">
        {/* Trend */}
        <section className="ap-card">
          <header className="fin-card-head">
            <div>
              <h2 className="ap-card-title">Trend {year}</h2>
              <p className="ap-card-sub">Einnahmen kumuliert gegen {year - 1} (gestrichelt) und Ausgaben (dunkel)</p>
            </div>
            <div className="fin-trend-now">
              <b>{chfCompact(Math.round(trendNow[thisMonth] ?? 0))}</b>
              <span>
                bis {MONTHS[thisMonth]} · Vorjahr {chfCompact(Math.round(trendPrev[thisMonth] ?? 0))}
              </span>
            </div>
          </header>
          <AreaChart values={trendNow} compare={trendPrev} ghost={trendOut} labels={MONTHS} through={thisMonth + 1} format={(n) => chfCompact(Math.round(n))} height={220} />
        </section>

        {/* Kategorien */}
        <section className="ap-card">
          <header className="fin-card-head">
            <h2 className="ap-card-title">Wer zahlt was · {year}</h2>
            <Link href="/admin/finanzen/kontakte" className="fin-link">Kontakte <IconArrowRight size={14} /></Link>
          </header>
          <table className="fin-cat">
            <thead><tr><th>Kategorie / Stufe</th><th className="ap-num fin-cat-count">Anz.</th><th className="ap-num">Soll CHF</th><th className="ap-num">Bezahlt CHF</th></tr></thead>
            <tbody>
              {groups.map((g, i) => (
                <tr key={g.key} className={i === 0 || groups[i - 1].cat !== g.cat ? "is-first" : ""}>
                  <td>
                    {i === 0 || groups[i - 1].cat !== g.cat ? <span className="fin-cat-name">{CAT[g.cat]}</span> : null}
                    <Link href={`/admin/finanzen/kontakte?bereich=${g.cat}${year !== current ? `&year=${year}` : ""}`}>{g.tier}</Link>
                  </td>
                  <td className="ap-num fin-cat-count">{g.count}</td>
                  <td className="ap-num">{g.soll > 0 ? plain(g.soll) : "—"}</td>
                  <td className={`ap-num${g.soll > 0 && g.ist < g.soll ? " fin-warn" : ""}`}>{plain(g.ist)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <div className="fin-grid">
        {/* Geldfluss */}
        <section className="ap-card fin-flow" >
          <header className="fin-card-head">
            <div>
              <h2 className="ap-card-title">Geldfluss {year}</h2>
              <p className="ap-card-sub">Eingänge (Beiträge und Preisgelder) gegen Golf-Ausgaben, pro Monat</p>
            </div>
            <div className="fin-legend">
              <span><i className="fin-sw fin-sw--in" />Eingänge</span>
              <span><i className="fin-sw fin-sw--out" />Ausgaben</span>
            </div>
          </header>
          <div className="fin-bars" role="img" aria-label={`Eingänge ${chf(income)}, Ausgaben ${chf(expense)}`}>
            {flow.map((m, i) => (
              <div key={MONTHS[i]} className={`fin-bar-col${year === current && i > thisMonth ? " is-future" : ""}`} title={`${MONTHS[i]}: Eingänge ${chf(m.income)} · Ausgaben ${chf(m.expense)}`}>
                <div className="fin-bar-pair">
                  <span className="fin-bar fin-bar--in" style={{ height: `${(m.income / flowMax) * 100}%`, ...stagger(i) }} />
                  <span className="fin-bar fin-bar--out" style={{ height: `${(m.expense / flowMax) * 100}%`, ...stagger(i) }} />
                </div>
                <span className="fin-bar-label">{MONTHS[i]}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Quellen */}
        <section className="ap-card" >
          <h2 className="ap-card-title">Einnahmen nach Quelle</h2>
          <ul className="fin-rows">
            {sources.map((s) => (
              <li key={s.id}>
                <span className="fin-row-label">{s.label}</span>
                <span className="fin-row-bar"><i style={{ width: `${(s.amount / srcMax) * 100}%` }} className={`fin-src--${s.id}`} /></span>
                <span className="fin-row-val">{chfCompact(Math.round(s.amount))}</span>
              </li>
            ))}
          </ul>
          <h3 className="fin-mini-title">Zahlungsart</h3>
          {methodTotal > 0 ? (
            <>
              <div className="fin-stack" aria-hidden="true">
                {methods.map(([k, v]) => <i key={k} className={`fin-m--${k}`} style={{ width: `${(v / methodTotal) * 100}%` }} />)}
              </div>
              <ul className="fin-stack-legend">
                {methods.map(([k, v]) => (
                  <li key={k}><i className={`fin-m--${k}`} />{METHOD_LABEL[k] ?? k} <b>{pct(v, methodTotal)} %</b></li>
                ))}
              </ul>
            </>
          ) : (
            <p className="ap-hint">Noch keine Zahlungen in {year}.</p>
          )}
        </section>
      </div>

      {/* Offene Posten */}
      <section className="ap-card ap-card--flush" id="offen" >
        <header className="fin-card-head fin-pad">
          <div>
            <h2 className="ap-card-title">Offene Posten {year}</h2>
            <p className="ap-card-sub">Wer für {year} noch nicht oder nicht vollständig bezahlt hat, grösster Betrag zuerst.</p>
          </div>
          <CategoryTabs value={cat} counts={counts} onChange={setCat} />
        </header>
        {openShown.length === 0 ? (
          <div className="ap-empty fin-pad"><p className="ap-empty-title">Alles bezahlt.</p><p className="ap-empty-text">Für {year} ist in diesem Bereich nichts offen.</p></div>
        ) : (
          <div className="ap-table-wrap">
            <table className="ap-table fin-table">
              <thead>
                <tr><th>Kontakt</th><th className="fin-col-tier">Stufe</th><th className="ap-num fin-col-detail">Soll</th><th className="ap-num fin-col-detail">Bezahlt</th><th className="ap-num">Offen</th><th>Stand</th><th className="fin-col-last">Letzte Zahlung</th><th aria-label="Öffnen" /></tr>
              </thead>
              <tbody>
                {openShown.map(({ r, c }) => {
                  const stage = invoiceStage(r.invoice);
                  const since = daysSince(r.invoice?.reminder_sent_at ?? r.invoice?.invoice_mail_sent_at);
                  return (
                    <tr key={r.member.id}>
                      <td><Link href={`/admin/goenner/${r.member.id}`} className="ap-row-title">{r.member.name}</Link>{r.member.organization ? <span className="ap-row-sub">{r.member.organization}</span> : null}</td>
                      <td className="fin-col-tier">{tierTitle(r.member.membership_id)}</td>
                      <td className="ap-num fin-col-detail">{chf(c.soll)}</td>
                      <td className="ap-num fin-col-detail">{c.ist > 0 ? chf(c.ist) : "—"}</td>
                      <td className="ap-num fin-strong">{chf(c.soll - c.ist)}</td>
                      <td><span className={`ap-pill ap-pill--${c.state === "partial" ? "warn" : stage.tone}`}>{c.state === "partial" ? "teilbezahlt" : stage.label}</span>{since != null ? <span className="ap-row-sub">seit {since} Tagen</span> : null}</td>
                      <td className="fin-col-last fin-nowrap">{r.lastPaid ? dateCh(r.lastPaid) : "noch nie"}</td>
                      <td><Link href={`/admin/goenner/${r.member.id}`} className="ap-icon-btn" aria-label={`${r.member.name} öffnen`}><IconArrowRight size={16} /></Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="fin-grid fin-grid--3">
        {/* Jahresvergleich */}
        <section className="ap-card" >
          <h2 className="ap-card-title">Soll und Ist pro Jahr</h2>
          <ul className="fin-years">
            {summary.map((s) => (
              <li key={s.year} className={s.year === year ? "is-on" : ""}>
                <Link href={s.year === current ? "/admin/finanzen" : `/admin/finanzen?year=${s.year}`}>{s.year}</Link>
                <span className="fin-year-bar">
                  <i className="fin-year-soll" style={{ width: `${(s.soll / histMax) * 100}%` }} />
                  <i className="fin-year-ist" style={{ width: `${(Math.min(s.ist, Math.max(s.soll, s.ist)) / histMax) * 100}%` }} />
                </span>
                <span className="fin-row-val">{pct(s.ist, s.soll)} %</span>
              </li>
            ))}
          </ul>
          <p className="ap-hint">Grau = Soll, schwarz = bezahlt.</p>
        </section>

        {/* Rückstände */}
        <section className="ap-card" >
          <h2 className="ap-card-title">Mögliche Rückstände</h2>
          <p className="ap-card-sub">Geschätzt aus dem heutigen Jahresbeitrag ab Eintritt. Bitte prüfen, ob für diese Jahre wirklich etwas vereinbart war.</p>
          {backlog.length === 0 ? (
            <p className="ap-hint">Keine Rückstände.</p>
          ) : (
            <ul className="fin-list">
              {backlog.slice(0, 8).map((r) => (
                <li key={r.member.id}>
                  <Link href={`/admin/goenner/${r.member.id}`}>{r.member.name}</Link>
                  <span className="fin-list-sub">{r.cells.filter((c) => c.year < current && (c.state === "arrears" || c.state === "partial")).map((c) => c.year).join(", ")}</span>
                  <b>{chfCompact(r.arrears)}</b>
                </li>
              ))}
            </ul>
          )}
          <Link href="/admin/finanzen/kontakte?status=open" className="fin-link">Alle offenen Kontakte <IconArrowRight size={14} /></Link>
        </section>

        {/* Letzte Zahlungen */}
        <section className="ap-card" >
          <h2 className="ap-card-title">Letzte Zahlungen</h2>
          <ul className="fin-list">
            {recent.map((p) => (
              <li key={p.id}>
                <Link href={`/admin/goenner/${p.member_id}`}>{names.get(p.member_id) ?? "Unbekannt"}</Link>
                <span className="fin-list-sub">{dateCh(p.paid_on)} · {METHOD_LABEL[p.method] ?? p.method}</span>
                <b>{chfCompact(Number(p.amount_chf))}</b>
              </li>
            ))}
          </ul>
          <div className="fin-links">
            <Link href="/admin/finanzen/zahlungen" className="fin-link"><IconDownload size={14} /> Alle Zahlungen und Export</Link>
            <Link href="/admin/finanzen/matrix" className="fin-link"><IconUsers size={14} /> Zahlungen pro Kontakt</Link>
          </div>
        </section>
      </div>
    </div>
  );
}
