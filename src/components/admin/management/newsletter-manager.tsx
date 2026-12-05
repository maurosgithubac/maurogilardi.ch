"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { IconDownload, IconPlus, IconSearch } from "@/components/admin/admin-icons";
import { dateCh } from "@/components/admin/admin-ui";
import { AdminPageHeader } from "@/components/admin/ui/admin-page-header";
import type { NewsletterContact } from "@/lib/beehiiv-admin";
import type { NewsletterStats } from "@/lib/beehiiv-stats";
import { downloadCsv, toCsv } from "@/lib/finance-ledger";

type Status = "all" | "active" | "other";
const PAGE = 80;
const STATUS_LABEL: Record<string, string> = { active: "aktiv", validating: "wird geprüft", pending: "ausstehend", inactive: "abgemeldet", needs_attention: "prüfen" };

export function NewsletterManager({ contacts, error, stats }: { contacts: NewsletterContact[]; error: string | null; stats: NewsletterStats | null }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<Status>("active");
  const [limit, setLimit] = useState(PAGE);
  const [form, setForm] = useState({ email: "", firstName: "", lastName: "", consent: false, welcome: false });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Zuwachs der letzten 12 Monate (nach Eintragungsdatum)
  const growth = useMemo(() => {
    const now = new Date();
    const months = Array.from({ length: 12 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
      return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: d.toLocaleDateString("de-CH", { month: "short" }), n: 0 };
    });
    for (const c of contacts) {
      const m = months.find((x) => c.created?.startsWith(x.key));
      if (m) m.n += 1;
    }
    return months;
  }, [contacts]);
  const gMax = Math.max(1, ...growth.map((g) => g.n));
  const active = contacts.filter((c) => c.status === "active").length;

  const needle = q.trim().toLowerCase();
  const shown = contacts
    .filter((c) => (status === "all" ? true : status === "active" ? c.status === "active" : c.status !== "active"))
    .filter((c) => !needle || `${c.email} ${c.firstName} ${c.lastName}`.toLowerCase().includes(needle));

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Eintragen fehlgeschlagen.");
      setMsg({ kind: "ok", text: `${form.email} ist eingetragen.` });
      setForm({ email: "", firstName: "", lastName: "", consent: false, welcome: false });
      router.refresh();
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Eintragen fehlgeschlagen." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ap-page mgm-page ap-stagger">
      <AdminPageHeader
        eyebrow="Management"
        title="Newsletter-Kontakte"
        description="Alle Abonnenten aus Beehiiv: suchen, prüfen, neue Kontakte mit Einwilligung eintragen."
        actions={
          <button
            type="button"
            className="ap-btn ap-btn--secondary"
            onClick={() => downloadCsv("newsletter-kontakte.csv", toCsv(["E-Mail", "Vorname", "Nachname", "Status", "Eingetragen", "Quelle"], shown.map((c) => [c.email, c.firstName, c.lastName, STATUS_LABEL[c.status] ?? c.status, c.created ? dateCh(c.created) : "", c.source])))}
          >
            <IconDownload size={16} /> CSV
          </button>
        }
      />

      {error ? <div className="ap-banner">{error}</div> : null}

      <div className="mgm-nl-top">
        <section className="ap-card mgm-card--ink mgm-nl-stats">
          <p className="mgm-label">Aktive Abonnenten</p>
          <p className="mgm-big">{(stats?.subscribers ?? active).toLocaleString("de-CH").replace(/['’]/g, "’")}</p>
          <dl className="mgm-t-stats">
            <div><dt>Öffnungen</dt><dd>{stats?.openRate != null ? `${stats.openRate.toFixed(1)} %` : "—"}</dd></div>
            <div><dt>Klicks</dt><dd>{stats?.clickRate != null ? `${stats.clickRate.toFixed(1)} %` : "—"}</dd></div>
            <div><dt>Geladen</dt><dd>{contacts.length}</dd></div>
          </dl>
        </section>
        <section className="ap-card">
          <h2 className="ap-card-title">Neue Kontakte pro Monat</h2>
          <div className="mgm-growth" role="img" aria-label="Neue Kontakte der letzten 12 Monate">
            {growth.map((g) => (
              <div key={g.key} title={`${g.label}: ${g.n}`}>
                <span className="mgm-growth-n">{g.n || ""}</span>
                <i style={{ height: `${(g.n / gMax) * 100}%` }} />
                <span className="mgm-growth-l">{g.label}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="ap-card">
          <h2 className="ap-card-title">Kontakt eintragen</h2>
          <form className="mgm-form" onSubmit={add}>
            <input className="ap-input" id="nl-email" type="email" required placeholder="E-Mail" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <div className="mgm-form-row">
              <input className="ap-input" id="nl-first" placeholder="Vorname" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
              <input className="ap-input" id="nl-last" placeholder="Nachname" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
            </div>
            <label className="fin-check"><input type="checkbox" id="nl-consent" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} /> Die Person hat dem Newsletter zugestimmt</label>
            <label className="fin-check"><input type="checkbox" id="nl-welcome" checked={form.welcome} onChange={(e) => setForm({ ...form, welcome: e.target.checked })} /> Willkommens-Mail senden</label>
            <button type="submit" className="ap-btn ap-btn--primary" disabled={busy || !form.consent || !form.email}><IconPlus size={16} /> Eintragen</button>
            {msg ? <p className={msg.kind === "ok" ? "ap-hint fin-up" : "ap-hint fin-err"} role="status">{msg.text}</p> : null}
          </form>
        </section>
      </div>

      <section className="ap-card fin-filters">
        <div className="fin-filter-row">
          <div className="ap-segment" role="group" aria-label="Status">
            {([["active", "Aktiv"], ["other", "Abgemeldet / offen"], ["all", "Alle"]] as [Status, string][]).map(([id, label]) => (
              <button key={id} type="button" className="ap-segment-btn" aria-pressed={status === id} onClick={() => { setStatus(id); setLimit(PAGE); }}>{label}</button>
            ))}
          </div>
          <label className="fin-search">
            <IconSearch size={16} />
            <input className="ap-input" type="search" id="nl-q" placeholder="E-Mail oder Name" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <span className="ap-hint">{shown.length} Kontakte</span>
        </div>
      </section>

      <section className="ap-card ap-card--flush">
        <div className="ap-table-wrap">
          <table className="ap-table fin-table">
            <thead><tr><th>E-Mail</th><th>Name</th><th>Status</th><th>Eingetragen</th><th>Quelle</th></tr></thead>
            <tbody>
              {shown.length === 0 ? (
                <tr className="ap-empty-row"><td colSpan={5}><p className="ap-hint">Keine Kontakte für diesen Filter.</p></td></tr>
              ) : (
                shown.slice(0, limit).map((c) => (
                  <tr key={c.id}>
                    <td className="ap-row-title">{c.email}</td>
                    <td>{[c.firstName, c.lastName].filter(Boolean).join(" ") || "—"}</td>
                    <td><span className={`ap-pill ap-pill--${c.status === "active" ? "ok" : "muted"}`}>{STATUS_LABEL[c.status] ?? c.status}</span></td>
                    <td className="fin-nowrap">{c.created ? dateCh(c.created) : "—"}</td>
                    <td className="fin-note">{c.source}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {shown.length > limit ? (
          <div className="fin-more"><button type="button" className="ap-btn ap-btn--ghost" onClick={() => setLimit((l) => l + PAGE)}>Weitere {Math.min(PAGE, shown.length - limit)} zeigen</button></div>
        ) : null}
      </section>
    </div>
  );
}
