"use client";

import { useMemo, useState } from "react";
import { IconDownload, IconFile } from "@/components/admin/admin-icons";
import { KINDS, KIND_LABEL, SCOPES, SCOPE_LABEL, chf, type ExportKind, type ExportScope } from "@/lib/finance-export";

export type ExportCategorySummary = {
  key: string;
  scope: ExportScope;
  kind: ExportKind;
  label: string;
  color: string;
  count: number;
  total: number;
};

type Format = "pdf" | "xlsx";

/** Dateiname aus Content-Disposition (filename* zuerst) */
function filenameFrom(res: Response, fallback: string): string {
  const cd = res.headers.get("Content-Disposition") ?? "";
  const star = /filename\*=UTF-8''([^;]+)/i.exec(cd);
  if (star) return decodeURIComponent(star[1]);
  const plain = /filename="([^"]+)"/i.exec(cd);
  return plain ? plain[1] : fallback;
}

export function FinanceExportClient({ year, categories }: { year: number; categories: ExportCategorySummary[] }) {
  const withData = useMemo(() => categories.filter((c) => c.count > 0).map((c) => c.key), [categories]);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(withData));
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toggle = (keys: string[], on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const k of keys) {
        if (on) next.add(k);
        else next.delete(k);
      }
      return next;
    });

  const only = (keys: string[]) => setSelected(new Set(keys));

  const chosen = categories.filter((c) => selected.has(c.key));
  const sumKind = (kind: ExportKind) => chosen.filter((c) => c.kind === kind).reduce((s, c) => s + c.total, 0);

  async function download(format: Format, keys: string[], busyId: string) {
    if (keys.length === 0) return;
    setBusy(busyId);
    setError(null);
    try {
      const all = keys.length === withData.length && withData.every((k) => keys.includes(k));
      const qs = new URLSearchParams({ year: String(year), format });
      if (!all) qs.set("keys", keys.join(","));
      const res = await fetch(`/api/admin/export?${qs.toString()}`);
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Fehler ${res.status}`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filenameFrom(res, `Finanzen-${year}.${format}`);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export fehlgeschlagen.");
    } finally {
      setBusy(null);
    }
  }

  const scopeKeys = (scope: ExportScope) => categories.filter((c) => c.scope === scope && c.count > 0).map((c) => c.key);
  const kindKeys = (kind: ExportKind) => categories.filter((c) => c.kind === kind && c.count > 0).map((c) => c.key);

  return (
    <div className="xp">
      <section className="ap-card xp-bar">
        <div className="xp-quick" role="group" aria-label="Schnellauswahl">
          <button type="button" className="xp-chip" onClick={() => only(withData)}>Alles</button>
          <button type="button" className="xp-chip" onClick={() => only(scopeKeys("golf"))}>Nur Golf</button>
          <button type="button" className="xp-chip" onClick={() => only(scopeKeys("privat"))}>Nur Privat</button>
          <button type="button" className="xp-chip" onClick={() => only(kindKeys("einnahmen"))}>Nur Einnahmen</button>
          <button type="button" className="xp-chip" onClick={() => only(kindKeys("ausgaben"))}>Nur Ausgaben</button>
          <button type="button" className="xp-chip" onClick={() => only([])}>Nichts</button>
        </div>
        <div className="xp-summary">
          <span>
            <strong>{chosen.length}</strong> {chosen.length === 1 ? "Kategorie" : "Kategorien"} gewählt
          </span>
          <span>Einnahmen CHF {chf(sumKind("einnahmen"))}</span>
          <span>Ausgaben CHF {chf(sumKind("ausgaben"))}</span>
        </div>
        <div className="xp-actions">
          <button
            type="button"
            className="ap-btn ap-btn--primary"
            disabled={chosen.length === 0 || busy !== null}
            onClick={() => download("pdf", chosen.map((c) => c.key), "all-pdf")}
          >
            <IconFile size={16} /> {busy === "all-pdf" ? "PDF wird erstellt …" : "PDF herunterladen"}
          </button>
          <button
            type="button"
            className="ap-btn ap-btn--secondary"
            disabled={chosen.length === 0 || busy !== null}
            onClick={() => download("xlsx", chosen.map((c) => c.key), "all-xlsx")}
          >
            <IconDownload size={16} /> {busy === "all-xlsx" ? "Excel wird erstellt …" : "Excel herunterladen"}
          </button>
        </div>
        {error ? (
          <p className="ap-banner ap-banner--warn xp-error" role="alert">
            {error}
          </p>
        ) : null}
      </section>

      <div className="xp-scopes">
        {SCOPES.map((scope) => {
          const inScope = categories.filter((c) => c.scope === scope);
          const keys = inScope.filter((c) => c.count > 0).map((c) => c.key);
          const on = keys.filter((k) => selected.has(k)).length;
          return (
            <section key={scope} className="ap-card xp-scope">
              <header className="xp-scope-head">
                <label className="xp-check">
                  <input
                    type="checkbox"
                    checked={keys.length > 0 && on === keys.length}
                    ref={(el) => {
                      if (el) el.indeterminate = on > 0 && on < keys.length;
                    }}
                    disabled={keys.length === 0}
                    onChange={(e) => toggle(keys, e.target.checked)}
                  />
                  <h2 className="ap-card-title">{SCOPE_LABEL[scope]}</h2>
                </label>
              </header>

              {KINDS.map((kind) => {
                const list = inScope.filter((c) => c.kind === kind);
                const kKeys = list.filter((c) => c.count > 0).map((c) => c.key);
                const kOn = kKeys.filter((k) => selected.has(k)).length;
                const total = list.reduce((s, c) => s + c.total, 0);
                return (
                  <div key={kind} className="xp-kind">
                    <div className="xp-kind-head">
                      <label className="xp-check">
                        <input
                          type="checkbox"
                          checked={kKeys.length > 0 && kOn === kKeys.length}
                          ref={(el) => {
                            if (el) el.indeterminate = kOn > 0 && kOn < kKeys.length;
                          }}
                          disabled={kKeys.length === 0}
                          onChange={(e) => toggle(kKeys, e.target.checked)}
                        />
                        <span className="xp-kind-label">{KIND_LABEL[kind]}</span>
                      </label>
                      <span className="xp-amount">CHF {chf(total)}</span>
                    </div>

                    {list.length === 0 ? (
                      <p className="xp-empty">
                        Für {SCOPE_LABEL[scope]} sind keine {KIND_LABEL[kind]} erfasst.
                      </p>
                    ) : (
                      <ul className="xp-list">
                        {list.map((c) => (
                          <li key={c.key} className={`xp-row${c.count === 0 ? " is-empty" : ""}`}>
                            <label className="xp-check xp-row-main">
                              <input
                                type="checkbox"
                                checked={selected.has(c.key)}
                                onChange={(e) => toggle([c.key], e.target.checked)}
                              />
                              <span className="xp-dot" style={{ background: c.color }} aria-hidden="true" />
                              <span className="xp-label">{c.label}</span>
                              <span className="xp-count">{c.count}</span>
                            </label>
                            <span className="xp-amount">{chf(c.total)}</span>
                            <span className="xp-row-actions">
                              <button
                                type="button"
                                className="xp-mini"
                                disabled={c.count === 0 || busy !== null}
                                title={`Nur ${c.label} als PDF`}
                                aria-label={`${c.label} als PDF herunterladen`}
                                onClick={() => download("pdf", [c.key], `${c.key}-pdf`)}
                              >
                                {busy === `${c.key}-pdf` ? "…" : "PDF"}
                              </button>
                              <button
                                type="button"
                                className="xp-mini"
                                disabled={c.count === 0 || busy !== null}
                                title={`Nur ${c.label} als Excel`}
                                aria-label={`${c.label} als Excel herunterladen`}
                                onClick={() => download("xlsx", [c.key], `${c.key}-xlsx`)}
                              >
                                {busy === `${c.key}-xlsx` ? "…" : "XLS"}
                              </button>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
  );
}
