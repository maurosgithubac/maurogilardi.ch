"use client";

import { AdminRechnungDialog, artLabelOf, detectStatus } from "@/components/admin-rechnung-dialog";
import { LabelsDialog } from "@/components/admin/labels-dialog";
import { openInvoiceMail, seasonOptions } from "@/lib/admin-invoice-mail";
import Link from "next/link";
import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  adminMembershipOptions,
  contributionTypeLabel,
  contributionTypeOptions,
  inquiryTierLabel,
  inquiryTierShort,
  memberCategoryLabel,
  memberCategoryOptions,
} from "@/content/goennerMemberships";
import {
  GOENNER_FINANCE_START_YEAR,
  expectedChfForYear,
  type GoennerAmountChange,
  paidOnForYear,
  paymentsInYear,
  withMemberTotals,
  type GoennerMemberRow,
  type GoennerPaymentRow,
} from "@/lib/goenner-finance";
import {
  IconArrowRight,
  IconCheck,
  IconFile,
  IconMail,
  IconPlus,
  IconSearch,
  IconDownload,
  IconSort,
  IconTrash,
} from "@/components/admin/admin-icons";
import { AdminRowMenu, type RowMenuItem } from "@/components/admin/admin-row-menu";
import { sendStandardMail, type StandardMailType } from "@/lib/admin-send-mail";
import {
  CategoryTabs,
  ContributionTag,
  StatusBadge,
  TierTag,
  categoryOf,
  chf,
  type CategoryFilter,
} from "@/components/admin/admin-ui";

type Props = {
  members: GoennerMemberRow[];
  payments: GoennerPaymentRow[];
  /** Betragswechsel ab einem Jahr (Migration 034) */
  changes?: GoennerAmountChange[];
  /** Saison, für die Status und Beträge gelten (von der Übersicht gesteuert) */
  year: number;
  initialStatus?: StatusFilter;
  initialCategory?: CategoryFilter;
};

export type StatusFilter = "all" | "open" | "paid";
type SortKey = "name" | "tier" | "contribution" | "amount" | "status" | "total";
type SortState = { key: SortKey; dir: "asc" | "desc" };

/** Höchstens so viele Rechnungs-Entwürfe auf einmal */
const MAX_BATCH = 10;

const tierOrder = new Map(adminMembershipOptions.map((t, i) => [t.id, i]));

/** Aufsteigend: offen → bezahlt → ohne Betrag → inaktiv */
function statusRank(m: { isPaid: boolean; billable: boolean; active: boolean }) {
  if (!m.active && !m.isPaid) return 3;
  if (m.isPaid) return 1;
  return m.billable ? 0 : 2;
}

/** Liste aller Gönner, Sponsoren und Partner: Suche, Filter, Sortierung. Teil der Übersicht. */
export function AdminGoennerMembersClient({ members, payments, changes = [], year, initialStatus, initialCategory }: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const currentYear = new Date().getFullYear();
  const [query, setQuery] = useState("");
  const [onlyActive, setOnlyActive] = useState(true);
  const [status, setStatus] = useState<StatusFilter>(initialStatus ?? "all");
  const [tier, setTier] = useState<string>("all");
  const [category, setCategory] = useState<CategoryFilter>(initialCategory ?? "all");
  const [sort, setSort] = useState<SortState>({ key: "name", dir: "asc" });
  const [showAdd, setShowAdd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rechnungFor, setRechnungFor] = useState<GoennerMemberRow[] | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [labelsFor, setLabelsFor] = useState<string[] | null>(null);
  const [batch, setBatch] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [wallOverride, setWallOverride] = useState<Record<string, boolean>>({});

  const enriched = useMemo(
    () =>
      members
        .map((m) => {
          const inYear = paymentsInYear(payments, m.id, year);
          // Soll für das gewählte Jahr: 0 vor dem Eintritt, Betragswechsel erst ab ihrem Jahr
          const expected = expectedChfForYear(m, year, changes);
          return {
            ...withMemberTotals(m, payments),
            cat: categoryOf(m),
            expected,
            // Nur Einträge mit Betrag haben ein Soll (Material-Partner / offene Vereinbarungen nicht)
            billable: expected > 0,
            paidInYear: inYear.reduce((s, p) => s + Number(p.amount_chf || 0), 0),
            isPaid: inYear.length > 0,
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name, "de-CH")),
    [members, payments, changes, year],
  );

  // Erstes Jahr mit Zahlung je Kontakt: daraus «neu» oder «bestehend» für den Rechnungstext
  const firstPaidYear = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of payments) map.set(p.member_id, Math.min(map.get(p.member_id) ?? p.year, p.year));
    return map;
  }, [payments]);

  // Basis für Bereichs-Zähler: Suche, Stufe, Aktiv — aber noch ohne Bereich/Status
  const searchBase = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter((m) => {
      if (onlyActive && !m.active) return false;
      if (tier !== "all" && m.membership_id !== tier) return false;
      if (!q) return true;
      return [
        m.name,
        m.customer_no ? String(m.customer_no) : "",
        m.organization || "",
        m.email || "",
        m.phone || "",
        m.city || "",
        inquiryTierLabel(m.membership_id),
        contributionTypeLabel(m.contribution_type),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [enriched, onlyActive, tier, query]);

  const categoryCounts: Record<CategoryFilter, number> = {
    all: searchBase.length,
    goenner: searchBase.filter((m) => m.cat === "goenner").length,
    sponsor: searchBase.filter((m) => m.cat === "sponsor").length,
    partner: searchBase.filter((m) => m.cat === "partner").length,
  };

  // Basis für Status-Zähler: zusätzlich Bereich
  const base = useMemo(
    () => (category === "all" ? searchBase : searchBase.filter((m) => m.cat === category)),
    [searchBase, category],
  );

  const counts = {
    all: base.length,
    open: base.filter((m) => m.billable && !m.isPaid).length,
    paid: base.filter((m) => m.isPaid).length,
  };

  const visible = useMemo(() => {
    const list = base.filter((m) => {
      if (status === "open" && (m.isPaid || !m.billable)) return false;
      if (status === "paid" && !m.isPaid) return false;
      return true;
    });
    const dir = sort.dir === "asc" ? 1 : -1;
    const byName = (a: (typeof list)[number], b: (typeof list)[number]) => a.name.localeCompare(b.name, "de-CH");
    return [...list].sort((a, b) => {
      let diff = 0;
      if (sort.key === "tier") diff = (tierOrder.get(a.membership_id) ?? 99) - (tierOrder.get(b.membership_id) ?? 99);
      else if (sort.key === "contribution")
        diff = contributionTypeLabel(a.contribution_type).localeCompare(contributionTypeLabel(b.contribution_type), "de-CH");
      else if (sort.key === "amount") diff = a.expected - b.expected;
      else if (sort.key === "total") diff = a.total_chf - b.total_chf;
      else if (sort.key === "status") diff = statusRank(a) - statusRank(b);
      else diff = byName(a, b);
      return diff * dir || byName(a, b);
    });
  }, [base, status, sort]);

  // Kennzahlen im gewählten Bereich
  const allActive = enriched.filter((m) => m.active).length;

  function toggleSort(key: SortKey) {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "amount" || key === "total" ? "desc" : "asc" },
    );
  }

  function sortHeader(key: SortKey, label: string, align?: "end", extraClass?: string) {
    const active = sort.key === key;
    return (
      <th
        scope="col"
        className={[align === "end" ? "ap-num" : "", extraClass ?? ""].filter(Boolean).join(" ") || undefined}
        aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
      >
        <button type="button" className={`ap-sort${active ? " is-active" : ""}`} onClick={() => toggleSort(key)}>
          {label}
          <IconSort dir={active ? sort.dir : null} />
        </button>
      </th>
    );
  }

  async function markPaid(member: (typeof enriched)[number]) {
    if (
      !window.confirm(
        `«${member.name}» für ${year} als bezahlt erfassen (${chf(member.expected)})?\nEs wird keine E-Mail versendet.`,
      )
    )
      return;
    setBusyId(member.id);
    setError(null);
    try {
      const res = await fetch("/api/admin/goenner-payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          member_id: member.id,
          amount_chf: member.expected,
          paid_on: paidOnForYear(year),
          membership_id: member.membership_id,
          method: "other",
          note: `Jahresbeitrag ${year}`,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Speichern fehlgeschlagen.");
        return;
      }
      startTransition(() => router.refresh());
    } finally {
      setBusyId(null);
    }
  }

  const wallReady = members.some((m) => typeof m.wall_visible === "boolean");

  function wallOn(member: GoennerMemberRow) {
    return wallOverride[member.id] ?? Boolean(member.wall_visible);
  }

  async function toggleWall(member: GoennerMemberRow) {
    const next = !wallOn(member);
    setWallOverride((prev) => ({ ...prev, [member.id]: next }));
    setError(null);
    setNotice(null);
    setBusyId(member.id);
    try {
      const res = await fetch(`/api/admin/goenner-members/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wall_visible: next }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setWallOverride((prev) => {
          const copy = { ...prev };
          delete copy[member.id];
          return copy;
        });
        setError(data.error || "Website-Anzeige konnte nicht gespeichert werden.");
        return;
      }
      setNotice(
        next ? `«${member.name}» wird auf der Website gezeigt.` : `«${member.name}» ist auf der Website ausgeblendet.`,
      );
      startTransition(() => router.refresh());
    } finally {
      setBusyId(null);
    }
  }

  /** Lädt eine .eml mit Dankesnachricht und Rechnung; Outlook öffnet sie als Entwurf. */
  async function openOutlookDraft(member: GoennerMemberRow, type: "invoice" | "twint" = "invoice", season: number = new Date().getFullYear(), status: "neu" | "bestand" = "neu") {
    if (type === "invoice") {
      setError(null);
      setNotice(null);
      setBusyId(member.id);
      try {
        await openInvoiceMail({
          mailUrl: `/api/admin/goenner-members/${member.id}/invoice-eml?year=${season}&status=${status}`,
        });
        setNotice(`Mail-Entwurf für ${member.name} heruntergeladen. Mit Doppelklick öffnen, prüfen, senden.`);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Mail-Entwurf konnte nicht erstellt werden.");
      } finally {
        setBusyId(null);
      }
      return;
    }
    setError(null);
    setNotice(null);
    setBusyId(member.id);
    try {
      const res = await fetch(`/api/admin/goenner-members/${member.id}/invoice-eml${type === "twint" ? "?type=twint" : ""}`);
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(typeof data.error === "string" ? data.error : "Outlook-Entwurf konnte nicht erstellt werden.");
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
      setNotice(`Outlook-Entwurf für ${member.name} erstellt. Datei öffnen, prüfen, senden.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Outlook-Entwurf konnte nicht erstellt werden.");
    } finally {
      setBusyId(null);
    }
  }

  async function downloadInvoicePdf(member: GoennerMemberRow) {
    setError(null);
    setNotice(null);
    setBusyId(member.id);
    try {
      const res = await fetch(`/api/admin/goenner-members/${member.id}/invoice-pdf`);
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(typeof data.error === "string" ? data.error : "PDF-Rechnung konnte nicht erstellt werden.");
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
      setNotice(`PDF-Rechnung für ${member.name} heruntergeladen.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "PDF-Rechnung konnte nicht erstellt werden.");
    } finally {
      setBusyId(null);
    }
  }

  async function sendMail(member: GoennerMemberRow, type: StandardMailType) {
    setError(null);
    setNotice(null);
    setBusyId(member.id);
    try {
      const msg = await sendStandardMail({ source: "member", id: member.id, type, name: member.name, email: member.email });
      if (msg) setNotice(msg);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Mail konnte nicht gesendet werden.");
    } finally {
      setBusyId(null);
    }
  }

  /** Rechnung nur für Kontakte mit Betrag und E-Mail */
  function canInvoice(m: GoennerMemberRow & { billable: boolean }) {
    return m.active && m.billable && Boolean(m.email?.includes("@"));
  }

  // Aus der Auswahl: wer eine Rechnung bekommen kann
  const invoiceable = enriched.filter((m) => selected.includes(m.id) && canInvoice(m));

  function toggleSelect(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  /** Offene der aktuellen Ansicht auswählen (für Rechnungen höchstens MAX_BATCH) */
  function selectOpen() {
    const ids = visible.filter((m) => canInvoice(m) && m.active && !m.isPaid).map((m) => m.id);
    setSelected(ids.slice(0, MAX_BATCH));
    if (ids.length > MAX_BATCH) setNotice(`${MAX_BATCH} von ${ids.length} offenen ausgewählt (Rechnungen höchstens ${MAX_BATCH} auf einmal). Danach die nächsten wählen.`);
  }

  /** Mehrere Entwürfe nacheinander laden: je eine .eml pro Kontakt, «neu/bestehend» pro Kontakt erkannt */
  async function createDrafts(list: GoennerMemberRow[], season: number) {
    setError(null);
    setNotice(null);
    setBatch({ done: 0, total: list.length });
    const failed: string[] = [];
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      const status = detectStatus(firstPaidYear.get(m.id) ?? null, season);
      try {
        await openInvoiceMail({ mailUrl: `/api/admin/goenner-members/${m.id}/invoice-eml?year=${season}&status=${status}` });
      } catch (e) {
        failed.push(`${m.name} (${e instanceof Error ? e.message : "Fehler"})`);
      }
      setBatch({ done: i + 1, total: list.length });
      // kurze Pause, damit der Browser jeden Download einzeln annimmt
      await new Promise((r) => setTimeout(r, 400));
    }
    setBatch(null);
    setSelected([]);
    const ok = list.length - failed.length;
    setNotice(`${ok} Rechnungs-Entwürfe heruntergeladen. Jede Datei mit Doppelklick öffnen, prüfen, senden.`);
    if (failed.length) setError(`Nicht erstellt: ${failed.join("; ")}`);
    startTransition(() => router.refresh());
  }

  function mailItems(m: GoennerMemberRow & { billable: boolean }): RowMenuItem[] {
    if (!m.billable || !m.email?.includes("@")) return [];
    return (["twint"] as const).map((type) => ({
      kind: "action" as const,
      label: "TWINT-Entwurf",
      icon: <IconMail size={14} />,
      disabled: busyId === m.id,
      onSelect: () => void openOutlookDraft(m, type),
    }));
  }

  async function onAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const fd = new FormData(event.currentTarget);
    try {
      const res = await fetch("/api/admin/goenner-members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fd.get("name"),
          email: fd.get("email"),
          phone: fd.get("phone"),
          membership_id: fd.get("membership_id"),
          annual_amount_chf: fd.get("annual_amount_chf"),
          category: fd.get("category"),
          contribution_type: fd.get("contribution_type"),
          organization: fd.get("organization"),
          member_since: fd.get("member_since"),
          notes: fd.get("notes"),
        }),
      });
      const data = (await res.json()) as { error?: string; member?: GoennerMemberRow };
      if (!res.ok) {
        setError(data.error || "Speichern fehlgeschlagen.");
        return;
      }
      setShowAdd(false);
      if (data.member) {
        startTransition(() => router.push(`/admin/goenner/${data.member!.id}`));
      } else {
        startTransition(() => router.refresh());
      }
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(id: string, name: string) {
    if (!window.confirm(`«${name}» und alle Zahlungen löschen?`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/goenner-members/${id}`, { method: "DELETE" });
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

  return (
    <section id="liste" className="ap-section" aria-labelledby="liste-heading">
      <AdminRechnungDialog
        open={rechnungFor !== null}
        names={(rechnungFor ?? []).map((m) => m.name)}
        artLabel={
          rechnungFor && rechnungFor.length > 1
            ? "Rechnungs-Entwürfe"
            : rechnungFor?.[0]
              ? artLabelOf(rechnungFor[0])
              : ""
        }
        firstPaidYear={rechnungFor?.length === 1 ? (firstPaidYear.get(rechnungFor[0].id) ?? null) : null}
        busy={busyId !== null || batch !== null}
        onClose={() => setRechnungFor(null)}
        onConfirm={({ status, season }) => {
          const list = rechnungFor ?? [];
          setRechnungFor(null);
          if (list.length === 1) void openOutlookDraft(list[0], "invoice", season, status === "bestand" ? "bestand" : "neu");
          else if (list.length > 1) void createDrafts(list, season);
        }}
      />
      <LabelsDialog open={labelsFor !== null} ids={labelsFor ?? []} onClose={() => setLabelsFor(null)} />
      <div className="mb-head">
        <div className="mb-head-text">
          <h2 id="liste-heading" className="mb-title">
            Alle Gönner, Sponsoren &amp; Partner
          </h2>
          <ul className="mb-facts" aria-label="Kennzahlen zur Liste">
            <li>
              <strong>{allActive}</strong> aktiv
            </li>
            {wallReady ? (
              <li>
                <strong>{members.filter((m) => wallOn(m)).length}</strong> auf der Website
              </li>
            ) : null}
            <li>Status und Beträge für {year}</li>
          </ul>
        </div>
        <div className="mb-head-actions">
        <a className="ap-btn ap-btn--secondary" href="/api/admin/goenner-contacts?format=csv" download title="Alle Kontakte mit Kategorie und letztem Beitrag als CSV (Excel)">
          <IconDownload size={16} />
          Kontakte (Excel)
        </a>
        <a className="ap-btn ap-btn--secondary" href="/api/admin/goenner-contacts?format=vcf" download title="Alle Kontakte als vCard für Kontakte-App oder Outlook">
          <IconDownload size={16} />
          vCard
        </a>
        <button
          type="button"
          className="ap-btn ap-btn--primary"
          aria-expanded={showAdd}
          aria-controls="ap-add-member"
          onClick={() => setShowAdd((v) => !v)}
        >
          {showAdd ? null : <IconPlus />}
          {showAdd ? "Abbrechen" : "Eintrag hinzufügen"}
        </button>
        </div>
      </div>

      {showAdd ? (
        <form id="ap-add-member" className="ap-card ap-form" onSubmit={onAdd}>
          <div className="ap-card-head">
            <h2 className="ap-h2">Neuer Eintrag</h2>
          </div>
          <div className="ap-form-grid ap-form-grid--3">
            <label className="ap-field">
              <span className="ap-label">Kategorie</span>
              <select
                className="ap-select"
                name="category"
                defaultValue={category === "all" ? "goenner" : category}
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
                name="contribution_type"
                defaultValue={category === "partner" ? "material" : "geld"}
              >
                {contributionTypeOptions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="ap-field">
              <span className="ap-label">Organisation</span>
              <input className="ap-input" name="organization" maxLength={200} placeholder="Firma, Verband (optional)" />
            </label>
            <label className="ap-field">
              <span className="ap-label">Name / Kontaktperson</span>
              <input className="ap-input" name="name" required maxLength={200} autoFocus />
            </label>
            <label className="ap-field">
              <span className="ap-label">E-Mail</span>
              <input className="ap-input" name="email" type="email" />
            </label>
            <label className="ap-field">
              <span className="ap-label">Telefon</span>
              <input className="ap-input" name="phone" type="tel" />
            </label>
            <label className="ap-field">
              <span className="ap-label">Stufe</span>
              <select
                className="ap-select"
                name="membership_id"
                defaultValue={category === "sponsor" ? "sponsoring" : category === "partner" ? "partner" : "birdie"}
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
              <input className="ap-input ap-input--num" name="annual_amount_chf" inputMode="decimal" placeholder="leer = Listenpreis / kein Betrag" />
            </label>
            <label className="ap-field">
              <span className="ap-label">Mitglied seit</span>
              <input className="ap-input" name="member_since" type="date" />
            </label>
            <label className="ap-field">
              <span className="ap-label">Notiz</span>
              <input className="ap-input" name="notes" maxLength={500} />
            </label>
          </div>
          <div className="ap-form-actions">
            <button type="button" className="ap-btn ap-btn--ghost" onClick={() => setShowAdd(false)}>
              Abbrechen
            </button>
            <button type="submit" className="ap-btn ap-btn--primary" disabled={busy}>
              {busy ? "Speichern…" : "Anlegen & öffnen"}
            </button>
          </div>
        </form>
      ) : null}

      <CategoryTabs value={category} counts={categoryCounts} onChange={setCategory} />

      {!wallReady && members.length > 0 ? (
        <p className="ap-banner ap-banner--warn" role="status">
          Der Schalter «Auf Website» fehlt noch. In Supabase ausführen:{" "}
          <code>supabase/022_member_wall_visible.sql</code>
        </p>
      ) : null}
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

      <div className="ap-toolbar mb-toolbar" role="search">
        <div className="ap-segment" role="group" aria-label="Status filtern">
          {(
            [
              ["all", "Alle"],
              ["open", "Offen"],
              ["paid", "Bezahlt"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className="ap-segment-btn"
              aria-pressed={status === id}
              onClick={() => setStatus(id)}
            >
              {label}
              <span className="ap-segment-count">{counts[id]}</span>
            </button>
          ))}
        </div>
        <label className="ap-search">
          <IconSearch />
          <span className="sr-only">Einträge suchen</span>
          <input
            type="search"
            className="ap-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name, Organisation, E-Mail, Ort…"
          />
        </label>
        <div className="ap-toolbar-filters">
          <label className="ap-field-inline">
            <span>Stufe</span>
            <select className="ap-select" value={tier} onChange={(e) => setTier(e.target.value)}>
              <option value="all">Alle</option>
              {adminMembershipOptions.map((t) => (
                <option key={t.id} value={t.id}>
                  {inquiryTierShort(t.id)}
                </option>
              ))}
            </select>
          </label>
          <label className="ap-field-inline ap-sort-select">
            <span>Sortieren</span>
            <select
              className="ap-select"
              value={`${sort.key}:${sort.dir}`}
              onChange={(e) => {
                const [key, dir] = e.target.value.split(":") as [SortKey, "asc" | "desc"];
                setSort({ key, dir });
              }}
            >
              <option value="name:asc">Name A–Z</option>
              <option value="name:desc">Name Z–A</option>
              <option value="status:asc">Offene zuerst</option>
              <option value="amount:desc">Jahresbetrag hoch → tief</option>
              <option value="total:desc">Total hoch → tief</option>
              <option value="tier:asc">Stufe</option>
              <option value="contribution:asc">Leistung</option>
            </select>
          </label>
          <label className="ap-switch">
            <input type="checkbox" checked={onlyActive} onChange={(e) => setOnlyActive(e.target.checked)} />
            <span>Nur aktive</span>
          </label>
          <button type="button" className="ap-btn ap-btn--ghost ap-btn--sm" onClick={selectOpen} disabled={batch !== null}>
            Offene auswählen
          </button>
          <button type="button" className="ap-btn ap-btn--ghost ap-btn--sm" onClick={() => setSelected(visible.map((m) => m.id))} disabled={batch !== null}>
            Alle auswählen
          </button>
        </div>
      </div>

      <div className="ap-table-wrap mb-table-wrap">
        <table className="ap-table ap-table--members mb-table">
          <caption className="sr-only">
            Gönner, Sponsoren und Partner {year}, {visible.length} Einträge
          </caption>
          <thead>
            <tr>
              {sortHeader("name", "Name")}
              {sortHeader("tier", "Stufe")}
              {sortHeader("contribution", "Leistung", undefined, "mb-col-contrib")}
              {sortHeader("amount", "Jahresbetrag", "end", "mb-col-amount")}
              {sortHeader("status", `Status ${year}`)}
              {sortHeader("total", "Total", "end")}
              {wallReady ? <th scope="col">Website</th> : null}
              <th scope="col" className="ap-col-actions">
                <span className="sr-only">Aktionen</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr className="ap-empty-row">
                <td colSpan={wallReady ? 8 : 7}>
                  <div className="ap-empty">
                    <p className="ap-empty-title">Keine Einträge für diese Auswahl</p>
                    <p className="ap-empty-text">Passe die Filter an oder leere die Suche.</p>
                    <button
                      type="button"
                      className="ap-btn ap-btn--secondary ap-btn--sm"
                      onClick={() => {
                        setQuery("");
                        setStatus("all");
                        setTier("all");
                        setCategory("all");
                        setOnlyActive(true);
                      }}
                    >
                      Filter zurücksetzen
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              visible.map((m) => (
                <tr
                  key={m.id}
                  className={[m.active ? "" : "is-inactive", selected.includes(m.id) ? "is-selected" : ""].filter(Boolean).join(" ") || undefined}
                >
                  <td className="ap-cell-name">
                    <span className="mb-name-line">
                      <input
                        type="checkbox"
                        className="mb-select"
                        checked={selected.includes(m.id)}
                        onChange={() => toggleSelect(m.id)}
                        aria-label={`${m.name} auswählen`}
                      />
                      <Link href={`/admin/goenner/${m.id}`} className="ap-row-title">
                        {m.name}
                      </Link>
                      {category === "all" && m.cat !== "goenner" ? (
                        <span className={`ap-cat ap-cat--${m.cat}`}>{memberCategoryLabel(m.cat)}</span>
                      ) : null}
                      {!m.active ? <span className="ap-tag-muted">inaktiv</span> : null}
                    </span>
                    {m.customer_no || m.organization || m.member_since ? (
                      <span className="mb-sub">
                        {m.customer_no ? <span>Kd. {m.customer_no}</span> : null}
                        {m.organization ? <span>{m.organization}</span> : null}
                        {m.member_since ? <span>seit {m.member_since.slice(0, 4)}</span> : null}
                      </span>
                    ) : null}
                    <span className="mb-contact">
                      {m.email ? <a href={`mailto:${m.email}`}>{m.email}</a> : null}
                      {m.phone ? <a href={`tel:${m.phone.replace(/\s/g, "")}`}>{m.phone}</a> : null}
                      {!m.email && !m.phone ? <span>Kein Kontakt</span> : null}
                    </span>
                  </td>
                  <td data-label="Stufe">
                    <TierTag id={m.membership_id}>{inquiryTierShort(m.membership_id)}</TierTag>
                  </td>
                  <td data-label="Leistung" className="mb-col-contrib">
                    <ContributionTag id={m.contribution_type}>{contributionTypeLabel(m.contribution_type)}</ContributionTag>
                  </td>
                  <td className="ap-num mb-col-amount" data-label="Jahresbetrag">
                    {m.billable ? chf(m.expected) : <span className="ap-dim" title="Kein fixer Betrag">—</span>}
                  </td>
                  <td data-label={`Status ${year}`}>
                    {m.isPaid ? (
                      <>
                        <StatusBadge state="paid">Bezahlt</StatusBadge>
                        {Math.abs(m.paidInYear - m.expected) >= 0.005 ? (
                          <span className="ap-row-sub">{chf(m.paidInYear)}</span>
                        ) : null}
                      </>
                    ) : !m.billable ? (
                      <StatusBadge state="none">
                        {m.contribution_type === "material" ? "Sachleistung" : "Ohne Betrag"}
                      </StatusBadge>
                    ) : m.active ? (
                      <StatusBadge state="open">Offen</StatusBadge>
                    ) : (
                      <StatusBadge state="none">Keine Zahlung</StatusBadge>
                    )}
                  </td>
                  <td className="ap-num ap-num--strong" data-label={`Total seit ${GOENNER_FINANCE_START_YEAR}`}>
                    {m.total_chf > 0 || m.billable ? chf(m.total_chf) : <span className="ap-dim">—</span>}
                  </td>
                  {wallReady ? (
                    <td data-label="Website">
                      <button
                        type="button"
                        className={`mb-wall${wallOn(m) ? " is-on" : ""}`}
                        aria-pressed={wallOn(m)}
                        title={wallOn(m) ? "Auf der Website sichtbar" : "Auf der Website ausgeblendet"}
                        aria-label={`${m.name}: ${wallOn(m) ? "auf der Website gezeigt" : "auf der Website ausgeblendet"}`}
                        disabled={busyId === m.id}
                        onClick={() => void toggleWall(m)}
                      >
                        <span className="mb-wall-track" aria-hidden="true" />
                        <span className="mb-wall-text">{wallOn(m) ? "Sichtbar" : "Ausgeblendet"}</span>
                      </button>
                    </td>
                  ) : null}
                  <td className="ap-col-actions">
                    <div className="ap-row-actions">
                      {canInvoice(m) ? (
                        <button
                          type="button"
                          className="ap-btn ap-btn--ghost ap-btn--sm mb-inv-btn"
                          disabled={busyId === m.id || batch !== null}
                          onClick={() => setRechnungFor([m])}
                          aria-label={`${m.name}: Rechnung als Mail-Entwurf`}
                          title="Rechnung als Mail-Entwurf"
                        >
                          <IconMail size={14} />
                          <span>Rechnung</span>
                        </button>
                      ) : null}
                      <AdminRowMenu
                        label={`Aktionen für ${m.name}`}
                        items={[
                          {
                            kind: "link",
                            label: "Öffnen",
                            href: `/admin/goenner/${m.id}`,
                            icon: <IconArrowRight size={14} />,
                          },
                          ...(!m.isPaid && m.active && m.billable
                            ? [
                                {
                                  kind: "action" as const,
                                  label: `Als bezahlt markieren (${year})`,
                                  icon: <IconCheck size={14} />,
                                  disabled: busyId === m.id,
                                  onSelect: () => void markPaid(m),
                                },
                              ]
                            : []),
                          ...mailItems(m),
                          {
                            kind: "action",
                            label: "Kontakt exportieren (vCard)",
                            icon: <IconDownload size={14} />,
                            onSelect: () => {
                              window.location.href = `/api/admin/goenner-contacts?format=vcf&id=${m.id}`;
                            },
                          },
                          {
                            kind: "action",
                            label: "Kontakt exportieren (Excel)",
                            icon: <IconDownload size={14} />,
                            onSelect: () => {
                              window.location.href = `/api/admin/goenner-contacts?format=csv&id=${m.id}`;
                            },
                          },
                          {
                            kind: "action",
                            label: "Löschen…",
                            danger: true,
                            disabled: busy,
                            icon: <IconTrash size={14} />,
                            onSelect: () => void onDelete(m.id, m.name),
                          },
                        ]}
                      />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selected.length > 0 || batch ? (
        <div className="mb-batch" role="region" aria-label="Auswahl für Rechnungs-Entwürfe">
          <span className="mb-batch-count">
            {batch ? (
              <>Erstelle {Math.min(batch.done + 1, batch.total)} von {batch.total}…</>
            ) : (
              <>
                <strong>{selected.length}</strong> ausgewählt
              </>
            )}
          </span>
          <div className="mb-batch-actions">
            <button type="button" className="ap-btn ap-btn--ghost ap-btn--sm" onClick={() => setSelected([])} disabled={batch !== null}>
              Aufheben
            </button>
            <button type="button" className="ap-btn ap-btn--ghost ap-btn--sm" disabled={batch !== null} onClick={() => setLabelsFor(selected)}>
              <IconFile size={14} />
              Etiketten
            </button>
            <button
              type="button"
              className="ap-btn ap-btn--primary ap-btn--sm"
              disabled={batch !== null || invoiceable.length === 0 || invoiceable.length > MAX_BATCH}
              title={
                invoiceable.length > MAX_BATCH
                  ? `Rechnungen höchstens ${MAX_BATCH} auf einmal`
                  : invoiceable.length < selected.length
                    ? "Nur aktive Kontakte mit Betrag und E-Mail bekommen eine Rechnung"
                    : undefined
              }
              onClick={() => setRechnungFor(invoiceable)}
            >
              <IconMail size={14} />
              {invoiceable.length > MAX_BATCH
                ? `Rechnungen: max. ${MAX_BATCH}`
                : invoiceable.length === 1
                  ? "Rechnungs-Entwurf"
                  : `${invoiceable.length} Rechnungs-Entwürfe`}
            </button>
          </div>
        </div>
      ) : null}
      <p className="ap-footnote">
        Rechnungs- und TWINT-Mails sendest du über «…» pro Person — sonst versendet diese Liste nichts. «Bezahlt {year}» verbucht den
        Jahresbetrag mit Datum {year === currentYear ? "heute" : `31.12.${year}`}.
      </p>
    </section>
  );
}
