"use client";

import { AdminRechnungDialog, artLabelOf } from "@/components/admin-rechnung-dialog";
import { openInvoiceMail, seasonOptions } from "@/lib/admin-invoice-mail";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type FormEvent } from "react";
import {
  adminMembershipOptions,
  contributionTypeLabel,
  contributionTypeOptions,
  inquiryTierShort,
  memberCategoryLabel,
  memberCategoryOptions,
  type ContributionType,
  type MemberCategory,
} from "@/content/goennerMemberships";
import {
  GOENNER_FINANCE_START_YEAR,
  expectedChfForYear,
  type GoennerAmountChange,
  formatDateCh,
  sumPaymentsForYear,
  sumPaymentsTotal,
  type GoennerMemberRow,
  type GoennerPaymentMethod,
  type GoennerPaymentRow,
} from "@/lib/goenner-finance";
import { IconDownload, IconFile, IconMail, IconTrash } from "@/components/admin/admin-icons";
import { AdminPageHeader } from "@/components/admin/ui/admin-page-header";
import { MemberInvoices } from "@/components/admin/finance/member-invoices";
import { MemberSpecialCases } from "@/components/admin/member-special-cases";
import type { InvoiceRow } from "@/lib/invoices";
import { CountUp } from "@/components/admin/ui/count-up";
import { sendStandardMail, type StandardMailType } from "@/lib/admin-send-mail";
import { ContributionTag, StatusBadge, TierTag, categoryOf, chf, chfCompact, dateCh } from "@/components/admin/admin-ui";

type Props = {
  member: GoennerMemberRow;
  payments: GoennerPaymentRow[];
  invoices: InvoiceRow[];
  invoicesMissing: boolean;
  changes: GoennerAmountChange[];
};

const METHODS: { id: GoennerPaymentMethod; label: string }[] = [
  { id: "twint", label: "TWINT" },
  { id: "bank", label: "Bank" },
  { id: "cash", label: "Bar" },
  { id: "other", label: "Andere" },
];

const methodLabel = (id: string) => METHODS.find((m) => m.id === id)?.label ?? id;

export function AdminGoennerMemberDetailClient({ member, payments, invoices, invoicesMissing, changes }: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);
  const [rechnungOpen, setRechnungOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState(member);
  const [invoiceBusy, setInvoiceBusy] = useState(false);
  const [mailBusy, setMailBusy] = useState<StandardMailType | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const year = new Date().getFullYear();
  const lastYear = year - 1;
  const total = sumPaymentsTotal(payments);
  const yearTotal = sumPaymentsForYear(payments, year);
  const lastYearTotal = sumPaymentsForYear(payments, lastYear);
  const lastPayment = payments[0] ?? null;
  // Betrag für das laufende Jahr, inkl. «ab Jahr X»-Wechsel und späterem Start
  const expected = expectedChfForYear(member, new Date().getFullYear(), changes);
  const paidThisYear = payments.some((p) => p.year === year);
  const billable = expected > 0;
  const cat = categoryOf(member);

  // Zeitleiste 2022 … heute: bezahlt / offen pro Jahr
  const timeline = useMemo(() => {
    const map = new Map<number, { sum: number; count: number }>();
    for (const p of payments) {
      if (p.year < GOENNER_FINANCE_START_YEAR) continue;
      const prev = map.get(p.year) || { sum: 0, count: 0 };
      map.set(p.year, { sum: prev.sum + Number(p.amount_chf), count: prev.count + 1 });
    }
    const list: { year: number; sum: number; count: number }[] = [];
    for (let y = GOENNER_FINANCE_START_YEAR; y <= year; y++) {
      const v = map.get(y);
      list.push({ year: y, sum: v?.sum ?? 0, count: v?.count ?? 0 });
    }
    return list;
  }, [payments, year]);
  const paidYears = timeline.filter((t) => t.count > 0).length;

  async function saveMember(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/goenner-members/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Speichern fehlgeschlagen.");
        return;
      }
      startTransition(() => router.refresh());
    } finally {
      setBusy(false);
    }
  }

  async function addPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const fd = new FormData(event.currentTarget);
    try {
      const res = await fetch("/api/admin/goenner-payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          member_id: member.id,
          amount_chf: fd.get("amount_chf"),
          paid_on: fd.get("paid_on"),
          season: fd.get("season"),
          membership_id: fd.get("membership_id") || member.membership_id,
          method: fd.get("method"),
          note: fd.get("note"),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Zahlung speichern fehlgeschlagen.");
        return;
      }
      event.currentTarget.reset();
      startTransition(() => router.refresh());
    } finally {
      setBusy(false);
    }
  }

  async function deletePayment(id: string) {
    if (!window.confirm("Diese Zahlung löschen?")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/goenner-payments/${id}`, { method: "DELETE" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Löschen fehlgeschlagen.");
        return;
      }
      startTransition(() => router.refresh());
    } finally {
      setBusy(false);
    }
  }

  /** Lädt eine .eml mit Dankesnachricht und Rechnung; Outlook öffnet sie als Entwurf. */
  async function downloadOutlookDraft(type: "invoice" | "twint" = "invoice", season: number = new Date().getFullYear(), status: "neu" | "bestand" = "neu") {
    if (type === "invoice") {
      setInvoiceBusy(true);
      setError(null);
      try {
        await openInvoiceMail({
          mailUrl: `/api/admin/goenner-members/${member.id}/invoice-eml?year=${season}&status=${status}`,
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Mail-Entwurf konnte nicht erstellt werden.");
      } finally {
        setInvoiceBusy(false);
      }
      return;
    }
    setInvoiceBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/goenner-members/${member.id}/invoice-eml${type === "twint" ? "?type=twint" : ""}`);
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "Outlook-Entwurf konnte nicht erstellt werden.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${type === "twint" ? "TWINT" : "Entwurf"}-${member.name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "")}.eml`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Download fehlgeschlagen.");
    } finally {
      setInvoiceBusy(false);
    }
  }

  async function downloadInvoice() {
    setInvoiceBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/goenner-members/${member.id}/invoice-pdf`);
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "PDF-Rechnung konnte nicht erstellt werden.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Rechnung-${member.name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "")}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Download fehlgeschlagen.");
    } finally {
      setInvoiceBusy(false);
    }
  }

  async function sendMail(type: StandardMailType) {
    setError(null);
    setNotice(null);
    setMailBusy(type);
    try {
      const msg = await sendStandardMail({ source: "member", id: member.id, type, name: member.name, email: member.email });
      if (msg) setNotice(msg);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Mail konnte nicht gesendet werden.");
    } finally {
      setMailBusy(null);
    }
  }

  const canMail = Boolean(member.email?.includes("@")) && billable;
  const mailTitle = !member.email?.includes("@")
    ? "Zuerst E-Mail-Adresse speichern"
    : !billable
      ? "Zuerst Stufe oder Jahresbetrag setzen"
      : undefined;

  const set = <K extends keyof GoennerMemberRow>(key: K, value: GoennerMemberRow[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const dirty = JSON.stringify(draft) !== JSON.stringify(member);

  return (
    <div className="ap-page mb-d">
      <AdminRechnungDialog
        open={rechnungOpen}
        names={[member.name]}
        artLabel={artLabelOf(member)}
        firstPaidYear={payments.length ? Math.min(...payments.map((p) => p.year)) : null}
        busy={invoiceBusy}
        onClose={() => setRechnungOpen(false)}
        onConfirm={({ status, season }) => {
          setRechnungOpen(false);
          void downloadOutlookDraft("invoice", season, status === "bestand" ? "bestand" : "neu");
        }}
      />

      <AdminPageHeader
        back={{ href: "/admin/finanzen/kontakte", label: "Gönner und Sponsoren" }}
        eyebrow={member.organization ? `${memberCategoryLabel(cat)}, ${member.organization}` : memberCategoryLabel(cat)}
        title={member.name}
        description={
          lastPayment
            ? `Die Rechnung basiert auf der letzten Einzahlung vom ${dateCh(lastPayment.paid_on)} (${chf(Number(lastPayment.amount_chf))}).`
            : "Für die Rechnung brauchst du mindestens eine erfasste Zahlung."
        }
        actions={
          <>
            <a
              className="ap-btn ap-btn--secondary"
              href={`/api/admin/goenner-contacts?format=vcf&id=${member.id}`}
              download
              title="Kontakt mit Kategorie und letztem Beitrag als vCard (Kontakte-App, Outlook)"
            >
              <IconDownload />
              vCard
            </a>
            <a
              className="ap-btn ap-btn--secondary"
              href={`/api/admin/goenner-contacts?format=csv&id=${member.id}`}
              download
              title="Kontakt mit allen Angaben als CSV (Excel)"
            >
              <IconDownload />
              Excel
            </a>
            <button
              type="button"
              className="ap-btn ap-btn--secondary"
              disabled={!canMail || mailBusy !== null}
              onClick={() => void downloadOutlookDraft("twint")}
              title={mailTitle ?? `TWINT-Mail mit Paylink über ${chf(expected)} an ${member.email}`}
            >
              <IconMail />
              TWINT-Entwurf
            </button>
            <button
              type="button"
              className="ap-btn ap-btn--primary"
              disabled={invoiceBusy}
              onClick={() => setRechnungOpen(true)}
              title="Mail-Entwurf mit Rechnung als PDF im Anhang"
            >
              <IconFile />
              Rechnung (Mail-Entwurf)
            </button>
          </>
        }
      >
        <div className="mb-chips">
          {member.customer_no ? <span className="mb-chip-no" title="Kundennummer">Kd. {member.customer_no}</span> : null}
          <TierTag id={member.membership_id}>{inquiryTierShort(member.membership_id)}</TierTag>
          <ContributionTag id={member.contribution_type}>{contributionTypeLabel(member.contribution_type)}</ContributionTag>
          {billable ? <span className="mb-chip-amount">{chf(expected)} / Jahr</span> : null}
          {paidThisYear ? (
            <StatusBadge state="paid">Bezahlt {year}</StatusBadge>
          ) : !billable ? (
            <StatusBadge state="none">{member.contribution_type === "material" ? "Sachleistung" : "Ohne fixen Betrag"}</StatusBadge>
          ) : member.active ? (
            <StatusBadge state="open">Offen {year}</StatusBadge>
          ) : null}
          {!member.active ? <span className="ap-tag-muted">inaktiv</span> : null}
          {member.member_since ? <span className="mb-chip-since">Mitglied seit {formatDateCh(member.member_since)}</span> : null}
        </div>
      </AdminPageHeader>

      {error ? (
        <p className="ap-banner ap-banner--error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="ap-banner ap-banner--ok" role="status">
          {notice}
        </p>
      ) : null}

      <dl className="mb-kpis ap-stagger">
        <div className="mb-kpi mb-kpi--hero">
          <dt>Bezahlt {year}</dt>
          <dd>
            <CountUp value={yearTotal} format={(n) => chfCompact(n === yearTotal ? n : Math.round(n))} />
          </dd>
        </div>
        <div className="mb-kpi">
          <dt>Vorjahr ({lastYear})</dt>
          <dd>
            <CountUp value={lastYearTotal} format={(n) => chfCompact(n === lastYearTotal ? n : Math.round(n))} />
          </dd>
        </div>
        <div className="mb-kpi">
          <dt>Total seit {GOENNER_FINANCE_START_YEAR}</dt>
          <dd>
            <CountUp value={total} format={(n) => chfCompact(n === total ? n : Math.round(n))} />
          </dd>
        </div>
        <div className="mb-kpi">
          <dt>Letzte Zahlung</dt>
          <dd className="mb-kpi-date">{lastPayment ? dateCh(lastPayment.paid_on) : "—"}</dd>
        </div>
      </dl>

      <section className="ap-card mb-history" aria-labelledby="history-heading" style={{ "--i": 4 } as React.CSSProperties}>
        <div className="ap-card-head">
          <h2 id="history-heading" className="ap-h2">
            Zahlungshistorie
          </h2>
          <span className="ap-card-sub">
            {paidYears} von {timeline.length} Jahren bezahlt
          </span>
        </div>
        <ol className="mb-years">
          {timeline.map((t) => {
            const state = t.count > 0 ? "paid" : t.year === year && member.active && billable ? "open" : "none";
            return (
              <li key={t.year} className={`mb-year is-${state}`}>
                <span className="mb-year-label">{t.year}</span>
                <StatusBadge state={state}>
                  {state === "paid" ? "Bezahlt" : state === "open" ? "Offen" : "Keine Zahlung"}
                </StatusBadge>
                <span className="mb-year-amount">{t.count > 0 ? chf(t.sum) : "—"}</span>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="mb-grid">
        <div className="mb-col mb-col--main">
        <form className="ap-card ap-form mb-card" onSubmit={saveMember} aria-labelledby="master-heading">
          <div className="ap-card-head">
            <h2 id="master-heading" className="ap-h2">
              Stammdaten
            </h2>
          </div>

          <fieldset className="ap-fieldset">
            <legend>Zuordnung</legend>
            <div className="ap-form-grid">
              <label className="ap-field">
                <span className="ap-label">Kategorie</span>
                <select
                  className="ap-select"
                  value={draft.category || "goenner"}
                  onChange={(e) => set("category", e.target.value as MemberCategory)}
                >
                  {memberCategoryOptions.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="ap-field">
                <span className="ap-label">Art der Leistung</span>
                <select
                  className="ap-select"
                  value={draft.contribution_type || "geld"}
                  onChange={(e) => set("contribution_type", e.target.value as ContributionType)}
                >
                  {contributionTypeOptions.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="ap-field ap-span-2">
                <span className="ap-label">Organisation</span>
                <input
                  className="ap-input"
                  value={draft.organization || ""}
                  placeholder="Firma, Verband (optional)"
                  onChange={(e) => set("organization", e.target.value)}
                />
              </label>
            </div>
          </fieldset>

          <fieldset className="ap-fieldset">
            <legend>Kontakt</legend>
            <div className="ap-form-grid">
              <label className="ap-field ap-span-2">
                <span className="ap-label">Name / Kontaktperson</span>
                <input className="ap-input" value={draft.name} onChange={(e) => set("name", e.target.value)} required />
              </label>
              <label className="ap-field">
                <span className="ap-label">E-Mail</span>
                <input
                  className="ap-input"
                  type="email"
                  value={draft.email || ""}
                  onChange={(e) => set("email", e.target.value)}
                />
              </label>
              <label className="ap-field">
                <span className="ap-label">Telefon</span>
                <input
                  className="ap-input"
                  type="tel"
                  value={draft.phone || ""}
                  onChange={(e) => set("phone", e.target.value)}
                />
              </label>
            </div>
          </fieldset>

          <fieldset className="ap-fieldset">
            <legend>Adresse</legend>
            <div className="ap-form-grid ap-form-grid--addr">
              <label className="ap-field ap-span-all">
                <span className="ap-label">Strasse</span>
                <input className="ap-input" value={draft.street || ""} onChange={(e) => set("street", e.target.value)} />
              </label>
              <label className="ap-field">
                <span className="ap-label">PLZ</span>
                <input
                  className="ap-input"
                  value={draft.postal_code || ""}
                  onChange={(e) => set("postal_code", e.target.value)}
                />
              </label>
              <label className="ap-field">
                <span className="ap-label">Ort</span>
                <input className="ap-input" value={draft.city || ""} onChange={(e) => set("city", e.target.value)} />
              </label>
            </div>
          </fieldset>

          <fieldset className="ap-fieldset">
            <legend>Beitrag</legend>
            <div className="ap-form-grid">
              <label className="ap-field">
                <span className="ap-label">Stufe</span>
                <select
                  className="ap-select"
                  value={draft.membership_id}
                  onChange={(e) => set("membership_id", e.target.value)}
                >
                  {adminMembershipOptions.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="ap-field">
                <span className="ap-label">Jahresbetrag (CHF)</span>
                <input
                  className="ap-input ap-input--num"
                  inputMode="decimal"
                  placeholder="leer = Listenpreis / kein Betrag"
                  value={draft.annual_amount_chf ?? ""}
                  onChange={(e) =>
                    set(
                      "annual_amount_chf",
                      e.target.value === "" ? null : Number(e.target.value.replace(",", ".")),
                    )
                  }
                />
              </label>
              <label className="ap-field">
                <span className="ap-label">Mitglied seit</span>
                <input
                  className="ap-input"
                  type="date"
                  value={draft.member_since ?? ""}
                  onChange={(e) => set("member_since", e.target.value || null)}
                />
              </label>
              <label className="ap-switch ap-span-2">
                <input type="checkbox" checked={draft.active} onChange={(e) => set("active", e.target.checked)} />
                <span>Aktiv — erscheint in Soll und offenen Beiträgen</span>
              </label>
              {"wall_visible" in member ? (
                <label className="ap-switch ap-span-2">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.wall_visible)}
                    onChange={(e) => set("wall_visible", e.target.checked)}
                  />
                  <span>Name auf der Website anzeigen — im Laufband der Gönnervereinigung</span>
                </label>
              ) : (
                <p className="ap-muted-sm ap-span-2">
                  Website-Anzeige noch nicht verfügbar. In Supabase ausführen:{" "}
                  <code>supabase/022_member_wall_visible.sql</code>
                </p>
              )}
            </div>
          </fieldset>

          <fieldset className="ap-fieldset">
            <legend>Notizen</legend>
            <label className="ap-field">
              <span className="sr-only">Notizen</span>
              <textarea
                className="ap-input ap-textarea"
                rows={3}
                value={draft.notes || ""}
                onChange={(e) => set("notes", e.target.value)}
              />
            </label>
          </fieldset>

          <div className="ap-form-actions mb-save">
            {dirty ? <span className="mb-dirty">Ungespeicherte Änderungen</span> : null}
            <button type="submit" className="ap-btn ap-btn--primary" disabled={busy}>
              {busy ? "Speichern…" : "Stammdaten speichern"}
            </button>
          </div>
        </form>
        </div>
        <div className="mb-col mb-col--side">
        <MemberSpecialCases member={member} changes={changes} expected={expected} />
        <form className="ap-card ap-form mb-card" onSubmit={addPayment} aria-labelledby="pay-heading">
          <div className="ap-card-head">
            <h2 id="pay-heading" className="ap-h2">
              Zahlung erfassen
            </h2>
          </div>
          <div className="ap-form-grid">
            <label className="ap-field">
              <span className="ap-label">Betrag (CHF)</span>
              <input
                className="ap-input ap-input--num"
                name="amount_chf"
                required
                inputMode="decimal"
                placeholder={expected ? String(expected) : "Betrag"}
              />
            </label>
            <label className="ap-field">
              <span className="ap-label">Datum</span>
              <input
                className="ap-input"
                name="paid_on"
                type="date"
                required
                defaultValue={new Date().toISOString().slice(0, 10)}
              />
            </label>
            <label className="ap-field">
              <span className="ap-label">Gilt für Saison</span>
              <select className="ap-select" name="season" defaultValue={new Date().getFullYear()}>
                {[new Date().getFullYear() - 1, new Date().getFullYear(), new Date().getFullYear() + 1].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
            <label className="ap-field">
              <span className="ap-label">Methode</span>
              <select className="ap-select" name="method" defaultValue="twint">
                {METHODS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="ap-field">
              <span className="ap-label">Stufe (Zahlung)</span>
              <select className="ap-select" name="membership_id" defaultValue={member.membership_id}>
                {adminMembershipOptions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="ap-field ap-span-2">
              <span className="ap-label">Notiz</span>
              <input className="ap-input" name="note" maxLength={400} />
            </label>
          </div>
          <div className="ap-form-actions">
            <button type="submit" className="ap-btn ap-btn--accent" disabled={busy}>
              {busy ? "Speichern…" : "Zahlung hinzufügen"}
            </button>
          </div>
        </form>
          <MemberInvoices invoices={invoices} missing={invoicesMissing} />
          <section className="ap-card mb-payments" aria-labelledby="payments-heading">
            <div className="ap-card-head">
              <h2 id="payments-heading" className="ap-h2">
                Zahlungen
              </h2>
              <span className="ap-count">{payments.length}</span>
            </div>
            {payments.length === 0 ? (
              <div className="ap-empty mb-empty">
                <p className="ap-empty-title">Noch keine Zahlungen</p>
                <p className="ap-empty-text">
                  Trage Beträge ab {GOENNER_FINANCE_START_YEAR} über «Zahlung erfassen» nach.
                </p>
              </div>
            ) : (
              <ul className="mb-pay-list">
                {payments.map((p) => (
                  <li key={p.id} className="mb-pay">
                    <div className="mb-pay-main">
                      <span className="mb-pay-date">{dateCh(p.paid_on)}</span>
                      <span className="mb-pay-amount">{chf(Number(p.amount_chf))}</span>
                    </div>
                    <div className="mb-pay-meta">
                      <span>{methodLabel(p.method)}</span>
                      {p.year !== Number(p.paid_on.slice(0, 4)) ? <span className="mb-pay-season">für Saison {p.year}</span> : null}
                      {p.membership_id ? (
                        <TierTag id={p.membership_id}>{inquiryTierShort(p.membership_id)}</TierTag>
                      ) : null}
                      {p.note ? <span className="mb-pay-note">{p.note}</span> : null}
                    </div>
                    <button
                      type="button"
                      className="ap-icon-btn ap-icon-btn--danger mb-pay-del"
                      disabled={busy}
                      onClick={() => void deletePayment(p.id)}
                      aria-label={`Zahlung vom ${dateCh(p.paid_on)} löschen`}
                      title="Zahlung löschen"
                    >
                      <IconTrash />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
