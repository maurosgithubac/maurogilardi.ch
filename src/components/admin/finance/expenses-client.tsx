"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdminPageHeader } from "@/components/admin/ui/admin-page-header";
import { IconCheck, IconClose, IconPlus, IconSearch, IconTrash } from "@/components/admin/admin-icons";
import { fmt } from "@/lib/budget";
import {
  AREA_LABEL,
  COST_LABEL,
  FLAT_RATE_SOURCE,
  MONTHS,
  PALETTE,
  type CategoryArea,
  type CostType,
  type ExpenseArea,
  type ExpenseCategory,
  type ExpenseRow,
  type ExpenseTag,
} from "@/lib/expenses";

type Props = {
  initialRows: ExpenseRow[];
  initialCategories: ExpenseCategory[];
  initialTags: ExpenseTag[];
  setupMissing: boolean;
};

type AreaFilter = "alle" | ExpenseArea;
type CostFilter = "alle" | CostType;
type ReviewFilter = "alle" | "offen" | "geprueft";
type SortKey = "datum" | "betrag";

const AREAS: ExpenseArea[] = ["golf", "privat", "gemischt"];
const CAT_AREAS: CategoryArea[] = ["golf", "gemischt", "privat", "ausgeschlossen"];
const NO_CAT = "__none__";

function dateCh(iso: string) {
  return `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
}

async function send(url: string, method: string, body: unknown) {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(data.error || "Speichern fehlgeschlagen.");
  return data;
}

export function ExpensesClient({ initialRows, initialCategories, initialTags, setupMissing }: Props) {
  const [allRows, setRows] = useState(initialRows);
  // Standard: nur Kosten der Selbständigkeit. Privates bleibt gespeichert und lässt sich einblenden.
  const [showPrivate, setShowPrivate] = useState(false);
  const rows = useMemo(() => (showPrivate ? allRows : allRows.filter((r) => r.area === "golf")), [allRows, showPrivate]);
  const [categories, setCategories] = useState(initialCategories);
  const [tags, setTags] = useState(initialTags);

  const [q, setQ] = useState("");
  const [area, setArea] = useState<AreaFilter>("alle");
  const [cost, setCost] = useState<CostFilter>("alle");
  const [month, setMonth] = useState<string>("alle");
  const [catFilter, setCatFilter] = useState<string[]>([]);
  const [tagFilter, setTagFilter] = useState<string[]>([]);
  const [review, setReview] = useState<ReviewFilter>("alle");
  const [showExcluded, setShowExcluded] = useState(false);
  const [sort, setSort] = useState<SortKey>("datum");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: "ok" | "error" } | null>(null);
  const [allTagsOpen, setAllTagsOpen] = useState(false);

  const tagDialog = useRef<HTMLDialogElement>(null);
  const catDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.tone === "error" ? 6000 : 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const catByName = useMemo(() => new Map(categories.map((c) => [c.name, c])), [categories]);
  const tagColor = useMemo(() => new Map(tags.map((t) => [t.name, t.color])), [tags]);

  const years = useMemo(() => Array.from(new Set(rows.map((r) => r.booked_on.slice(0, 4)))).sort(), [rows]);
  const monthOptions = useMemo(() => {
    const set = new Set(rows.map((r) => r.booked_on.slice(0, 7)));
    return Array.from(set).sort().reverse();
  }, [rows]);

  const subSuggestions = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const r of rows) {
      if (!r.subcategory) continue;
      if (!map.has(r.category)) map.set(r.category, new Set());
      map.get(r.category)!.add(r.subcategory);
    }
    return map;
  }, [rows]);

  // ---------- Filtern ----------
  const base = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (!showExcluded && !r.counted) return false;
      if (area !== "alle" && r.area !== area) return false;
      if (cost !== "alle" && r.cost_type !== cost) return false;
      if (month !== "alle" && !r.booked_on.startsWith(month)) return false;
      if (review === "offen" && r.reviewed) return false;
      if (review === "geprueft" && !r.reviewed) return false;
      if (tagFilter.length && !tagFilter.every((t) => r.tags.includes(t))) return false;
      if (needle) {
        const hay = `${r.merchant} ${r.description} ${r.category} ${r.subcategory} ${r.note} ${r.tags.join(" ")} ${fmt(r.amount_chf)}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [rows, q, area, cost, month, review, tagFilter, showExcluded]);

  const filtered = useMemo(() => {
    const list = catFilter.length ? base.filter((r) => catFilter.includes(r.category || NO_CAT)) : base;
    const sorted = [...list];
    if (sort === "betrag") sorted.sort((a, b) => b.amount_chf - a.amount_chf);
    else sorted.sort((a, b) => (a.booked_on < b.booked_on ? 1 : a.booked_on > b.booked_on ? -1 : 0));
    return sorted;
  }, [base, catFilter, sort]);

  // ---------- Pauschalen: ein Punkt in den Kennzahlen, darunter nach Kategorie ----------
  const flatCats = useMemo(() => Array.from(new Set(rows.filter((r) => r.source === FLAT_RATE_SOURCE && r.category).map((r) => r.category))).sort((a, b) => a.localeCompare(b, "de")), [rows]);
  const flat = useMemo(() => {
    const byCat = new Map<string, number>();
    let total = 0;
    for (const r of filtered) {
      if (!r.counted || r.source !== FLAT_RATE_SOURCE) continue;
      total += r.amount_chf;
      byCat.set(r.category, (byCat.get(r.category) ?? 0) + r.amount_chf);
    }
    return { total, byCat };
  }, [filtered]);
  const flatActive = flatCats.length > 0 && catFilter.length === flatCats.length && flatCats.every((c) => catFilter.includes(c));

  // ---------- Kennzahlen (nur gezählte) ----------
  const stats = useMemo(() => {
    const s = { total: 0, golf: 0, privat: 0, gemischt: 0, fix: 0, variabel: 0, open: 0, count: 0 };
    for (const r of filtered) {
      if (!r.reviewed) s.open += 1;
      if (!r.counted) continue;
      s.count += 1;
      s.total += r.amount_chf;
      s[r.area] += r.amount_chf;
      s[r.cost_type] += r.amount_chf;
    }
    return s;
  }, [filtered]);

  const monthsInView = useMemo(() => {
    if (month !== "alle") return 1;
    return Math.max(1, new Set(filtered.map((r) => r.booked_on.slice(0, 7))).size);
  }, [filtered, month]);

  // Kategorien-Übersicht: berechnet ohne Kategorie-Filter, damit man mehrere anklicken kann
  const catTotals = useMemo(() => {
    const m = new Map<string, { amount: number; count: number }>();
    for (const r of base) {
      if (!r.counted && !showExcluded) continue;
      const key = r.category || NO_CAT;
      const cur = m.get(key) ?? { amount: 0, count: 0 };
      cur.amount += r.amount_chf;
      cur.count += 1;
      m.set(key, cur);
    }
    return Array.from(m.entries()).sort((a, b) => b[1].amount - a[1].amount);
  }, [base, showExcluded]);
  const catMax = catTotals.length ? Math.max(...catTotals.map(([, v]) => v.amount)) : 1;

  const tagCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows) for (const t of r.tags) m.set(t, (m.get(t) ?? 0) + 1);
    return m;
  }, [rows]);
  const tagList = useMemo(
    () => Array.from(new Set([...tags.map((t) => t.name), ...tagCounts.keys()])).sort((a, b) => (tagCounts.get(b) ?? 0) - (tagCounts.get(a) ?? 0) || a.localeCompare(b, "de")),
    [tags, tagCounts],
  );
  const visibleTags = allTagsOpen ? tagList : tagList.slice(0, 14);

  // ---------- Speichern ----------
  const patchRow = useCallback(async (id: string, patch: Partial<ExpenseRow>) => {
    let before: ExpenseRow | undefined;
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        before = r;
        return { ...r, ...patch };
      }),
    );
    try {
      await send(`/api/admin/expenses/${id}`, "PATCH", patch);
      if (patch.tags) {
        setTags((prev) => {
          const known = new Set(prev.map((t) => t.name));
          const add = patch.tags!.filter((t) => !known.has(t)).map((name) => ({ id: name, name, color: "#6f6c66" }));
          return add.length ? [...prev, ...add] : prev;
        });
      }
    } catch (e) {
      if (before) setRows((prev) => prev.map((r) => (r.id === id ? before! : r)));
      setToast({ text: (e as Error).message, tone: "error" });
    }
  }, []);

  /** Kategorie setzen und Bereich passend mitziehen (Golf/Privat/Gemischt; „Nicht gezählt“ = aus dem Budget). */
  const categoryPatch = useCallback(
    (name: string): Partial<ExpenseRow> => {
      const cat = catByName.get(name);
      const patch: Partial<ExpenseRow> = { category: name };
      if (cat && cat.area !== "ausgeschlossen") patch.area = cat.area;
      if (cat) patch.counted = cat.area !== "ausgeschlossen";
      return patch;
    },
    [catByName],
  );

  async function bulk(payload: { set?: Partial<ExpenseRow>; addTag?: string; removeTag?: string }, label: string) {
    const ids = Array.from(selected);
    if (!ids.length) return;
    const prev = allRows;
    setRows((cur) =>
      cur.map((r) => {
        if (!selected.has(r.id)) return r;
        let next = { ...r, ...(payload.set ?? {}) };
        if (payload.addTag && !next.tags.includes(payload.addTag)) next = { ...next, tags: [...next.tags, payload.addTag] };
        if (payload.removeTag) next = { ...next, tags: next.tags.filter((t) => t !== payload.removeTag) };
        return next;
      }),
    );
    try {
      await send("/api/admin/expenses/bulk", "POST", { ids, ...payload });
      if (payload.addTag && !tags.some((t) => t.name === payload.addTag)) setTags((t) => [...t, { id: payload.addTag!, name: payload.addTag!, color: "#6f6c66" }]);
      setToast({ text: `${label}: ${ids.length} Buchungen`, tone: "ok" });
    } catch (e) {
      setRows(prev);
      setToast({ text: (e as Error).message, tone: "error" });
    }
  }

  // ---------- Auswahl ----------
  const allSelected = filtered.length > 0 && filtered.every((r) => selected.has(r.id));
  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(filtered.map((r) => r.id)));
  }
  function toggleOne(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  const selectedSum = useMemo(() => rows.filter((r) => selected.has(r.id)).reduce((s, r) => s + r.amount_chf, 0), [rows, selected]);

  const anyFilter = q || area !== "alle" || cost !== "alle" || month !== "alle" || catFilter.length || tagFilter.length || review !== "alle";
  function togglePrivate(on: boolean) {
    setShowPrivate(on);
    setSelected(new Set());
    setCatFilter([]);
    if (!on) setArea("alle");
  }
  function resetFilters() {
    setQ("");
    setArea("alle");
    setCost("alle");
    setMonth("alle");
    setCatFilter([]);
    setTagFilter([]);
    setReview("alle");
  }

  // Monatsgruppen für die Tabelle (nur bei Sortierung nach Datum)
  const groups = useMemo(() => {
    if (sort !== "datum") return [{ key: "all", label: "", rows: filtered }];
    const out: { key: string; label: string; rows: ExpenseRow[] }[] = [];
    for (const r of filtered) {
      const key = r.booked_on.slice(0, 7);
      let g = out[out.length - 1];
      if (!g || g.key !== key) {
        g = { key, label: `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`, rows: [] };
        out.push(g);
      }
      g.rows.push(r);
    }
    return out;
  }, [filtered, sort]);

  const categoriesByArea = useMemo(() => CAT_AREAS.map((a) => ({ area: a, list: categories.filter((c) => c.area === a) })).filter((g) => g.list.length), [categories]);

  const renderCategory = useCallback<RenderCategory>(
    (p) => <CategorySelect {...p} groups={categoriesByArea} known={catByName} />,
    [categoriesByArea, catByName],
  );

  const fixShare = stats.total > 0 ? Math.round((stats.fix / stats.total) * 100) : 0;

  return (
    <div className="ap-page ap-page--wide ex-page">
      <AdminPageHeader
        eyebrow="Finanzen"
        title="Ausgaben"
        description={showPrivate ? "Alle Buchungen, auch private. Änderungen werden sofort gespeichert." : "Kosten deiner Selbständigkeit, jede Buchung einzeln. Änderungen werden sofort gespeichert."}
        actions={
          <>
            <button type="button" className="ap-btn ap-btn--secondary" onClick={() => catDialog.current?.showModal()}>
              Kategorien
            </button>
            <button type="button" className="ap-btn ap-btn--secondary" onClick={() => tagDialog.current?.showModal()}>
              Tags verwalten
            </button>
          </>
        }
      />

      {setupMissing ? (
        <p className="ap-banner ap-banner--warn" role="status">
          Die Ausgaben-Tabellen fehlen noch. In Supabase ausführen: <code>supabase/035_expenses.sql</code>, danach die Import-Datei <code>036_ausgaben_2026_import.sql</code>.
        </p>
      ) : allRows.length === 0 ? (
        <p className="ap-banner ap-banner--warn" role="status">
          Noch keine Buchungen. Import-Datei <code>036_ausgaben_2026_import.sql</code> im Supabase SQL Editor ausführen.
        </p>
      ) : null}

      {/* Kennzahlen */}
      <section className="ex-kpis" aria-label="Kennzahlen der gefilterten Buchungen">
        <div className="ex-kpi ex-kpi--main">
          <p className="ex-kpi-label">{showPrivate ? "Total" : "Selbständigkeit"} {years.length === 1 ? years[0] : ""}</p>
          <p className="ex-kpi-value">CHF {fmt(stats.total)}</p>
          <p className="ex-kpi-hint">
            {stats.count} Buchungen · Ø {fmt(stats.total / monthsInView)} / Monat
          </p>
        </div>
        {(showPrivate ? AREAS : []).map((a) => (
          <button
            key={a}
            type="button"
            className={`ex-kpi ex-kpi--btn ex-kpi--${a}`}
            aria-pressed={area === a}
            onClick={() => setArea(area === a ? "alle" : a)}
          >
            <p className="ex-kpi-label">{AREA_LABEL[a]}</p>
            <p className="ex-kpi-value">{fmt(stats[a])}</p>
            <p className="ex-kpi-hint">{stats.total > 0 ? Math.round((stats[a] / stats.total) * 100) : 0} %</p>
          </button>
        ))}
        {flatCats.length ? (
          <button type="button" className="ex-kpi ex-kpi--btn ex-kpi--flat" aria-pressed={flatActive} onClick={() => setCatFilter(flatActive ? [] : flatCats)}>
            <p className="ex-kpi-label">Pauschalen (Steuerabzug)</p>
            <p className="ex-kpi-value">{fmt(flat.total)}</p>
            <span className="ex-flat-bar" aria-hidden="true">
              {flatCats.map((c) => (
                <span key={c} style={{ flexGrow: flat.byCat.get(c) ?? 0, background: catByName.get(c)?.color ?? "#9a9590" }} />
              ))}
            </span>
            {flatCats.map((c) => (
              <p key={c} className="ex-kpi-hint ex-flat-line">
                <span className="ex-dot" style={{ background: catByName.get(c)?.color ?? "#9a9590" }} />
                <span>{c}</span>
                <span className="ex-num">{fmt(flat.byCat.get(c) ?? 0)}</span>
              </p>
            ))}
          </button>
        ) : null}
        <div className="ex-kpi">
          <p className="ex-kpi-label">Fix · Variabel</p>
          <div className="ex-split" aria-hidden="true">
            <span style={{ width: `${fixShare}%` }} />
          </div>
          <p className="ex-kpi-hint">
            Fix {fmt(stats.fix)} ({fixShare} %) · Variabel {fmt(stats.variabel)}
          </p>
        </div>
        <button type="button" className="ex-kpi ex-kpi--btn" aria-pressed={review === "offen"} onClick={() => setReview(review === "offen" ? "alle" : "offen")}>
          <p className="ex-kpi-label">Noch nicht geprüft</p>
          <p className="ex-kpi-value">{stats.open}</p>
          <p className="ex-kpi-hint">antippen zum Filtern</p>
        </button>
      </section>

      {/* Kategorien */}
      <section className="ap-card ex-cats" aria-label="Ausgaben nach Kategorie">
        <div className="ex-cats-head">
          <h2 className="ex-h2">Nach Kategorie</h2>
          {catFilter.length ? (
            <button type="button" className="ap-btn ap-btn--ghost ap-btn--sm" onClick={() => setCatFilter([])}>
              Kategorie-Filter aufheben
            </button>
          ) : (
            <span className="ex-muted">Antippen, um zu filtern (mehrere möglich)</span>
          )}
        </div>
        <ul className="ex-cat-grid">
          {catTotals.map(([name, v]) => {
            const cat = catByName.get(name);
            const active = catFilter.includes(name);
            return (
              <li key={name}>
                <button
                  type="button"
                  className="ex-cat"
                  aria-pressed={active}
                  onClick={() => setCatFilter((cur) => (cur.includes(name) ? cur.filter((c) => c !== name) : [...cur, name]))}
                >
                  <span className="ex-cat-top">
                    <span className="ex-dot" style={{ background: cat?.color ?? "#9a9590" }} />
                    <span className="ex-cat-name">{name === NO_CAT ? "Ohne Kategorie" : name}</span>
                    <span className="ex-cat-amount">{fmt(v.amount)}</span>
                  </span>
                  <span className="ex-cat-bar" aria-hidden="true">
                    <span style={{ width: `${Math.max(2, (v.amount / catMax) * 100)}%`, background: cat?.color ?? "#9a9590" }} />
                  </span>
                  <span className="ex-cat-meta">
                    {v.count} Buchungen{cat ? ` · ${AREA_LABEL[cat.area]}` : ""}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Filter */}
      <section className="ap-card ex-filters" aria-label="Filter">
        <div className="ex-filter-row">
          <label className="ex-search">
            <IconSearch size={16} />
            <input type="search" className="ap-input" placeholder="Suchen: Händler, Text, Betrag, Tag …" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          {showPrivate ? (
            <div className="ap-segment" role="group" aria-label="Bereich">
              {(["alle", ...AREAS] as AreaFilter[]).map((a) => (
                <button key={a} type="button" className="ap-segment-btn" aria-pressed={area === a} onClick={() => setArea(a)}>
                  {a === "alle" ? "Alle" : AREA_LABEL[a]}
                </button>
              ))}
            </div>
          ) : null}
          <div className="ap-segment" role="group" aria-label="Kostenart">
            {(["alle", "fix", "variabel"] as CostFilter[]).map((c) => (
              <button key={c} type="button" className="ap-segment-btn" aria-pressed={cost === c} onClick={() => setCost(c)}>
                {c === "alle" ? "Fix + Variabel" : COST_LABEL[c]}
              </button>
            ))}
          </div>
          <select className="ap-select ex-filter-select" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Monat">
            <option value="alle">Alle Monate</option>
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {MONTHS[Number(m.slice(5, 7)) - 1]} {m.slice(0, 4)}
              </option>
            ))}
          </select>
          <select className="ap-select ex-filter-select" value={review} onChange={(e) => setReview(e.target.value as ReviewFilter)} aria-label="Prüfstatus">
            <option value="alle">Geprüft + offen</option>
            <option value="offen">Nur offen</option>
            <option value="geprueft">Nur geprüft</option>
          </select>
          <label className="ex-toggle">
            <input type="checkbox" checked={showExcluded} onChange={(e) => setShowExcluded(e.target.checked)} />
            <span>Nicht gezählte zeigen</span>
          </label>
          <label className="ex-toggle">
            <input type="checkbox" checked={showPrivate} onChange={(e) => togglePrivate(e.target.checked)} />
            <span>Private zeigen</span>
          </label>
          <div className="ap-segment" role="group" aria-label="Sortierung">
            <button type="button" className="ap-segment-btn" aria-pressed={sort === "datum"} onClick={() => setSort("datum")}>
              Datum
            </button>
            <button type="button" className="ap-segment-btn" aria-pressed={sort === "betrag"} onClick={() => setSort("betrag")}>
              Betrag
            </button>
          </div>
          {anyFilter ? (
            <button type="button" className="ap-btn ap-btn--ghost ap-btn--sm" onClick={resetFilters}>
              Filter zurücksetzen
            </button>
          ) : null}
        </div>
        <div className="ex-tagbar" role="group" aria-label="Nach Tags filtern (alle gewählten müssen passen)">
          <span className="ex-tagbar-label">Tags</span>
          {visibleTags.map((t) => {
            const active = tagFilter.includes(t);
            return (
              <button
                key={t}
                type="button"
                className="ex-tag ex-tag--filter"
                aria-pressed={active}
                style={{ "--tag": tagColor.get(t) ?? "#6f6c66" } as React.CSSProperties}
                onClick={() => setTagFilter((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]))}
              >
                {t}
                <span className="ex-tag-count">{tagCounts.get(t) ?? 0}</span>
              </button>
            );
          })}
          {tagList.length > 14 ? (
            <button type="button" className="ex-linkbtn" onClick={() => setAllTagsOpen((v) => !v)}>
              {allTagsOpen ? "weniger" : `alle ${tagList.length} Tags`}
            </button>
          ) : null}
        </div>
      </section>

      {/* Tabelle */}
      <section className="ap-card ap-card--flush ex-table-card" aria-label="Buchungen">
        <div className="ex-table-head">
          <p className="ex-muted">
            {filtered.length} Buchungen angezeigt{selected.size ? ` · ${selected.size} gewählt` : ""}
          </p>
        </div>
        <div className="ex-table-wrap">
          <table className="ex-table">
            <thead>
              <tr>
                <th className="ex-col-check">
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Alle angezeigten wählen" />
                </th>
                <th className="ex-col-date">Datum</th>
                <th>Buchung</th>
                <th className="ex-col-cat">Kategorie</th>
                <th className="ex-col-area">Bereich · Kosten</th>
                <th className="ex-col-amount">CHF</th>
                <th className="ex-col-rev">
                  <span className="ex-sr">Geprüft</span>✓
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr className="ex-empty">
                  <td colSpan={7}>Keine Buchungen für diese Filter.</td>
                </tr>
              ) : null}
              {groups.map((g) => {
                const sum = g.rows.reduce((s, r) => s + (r.counted ? r.amount_chf : 0), 0);
                return (
                  <Fragment key={g.key}>
                    {g.label ? (
                      <tr className="ex-month">
                        <td colSpan={7}>
                          <span className="ex-month-name">{g.label}</span>
                          <span className="ex-month-meta">
                            {g.rows.length} Buchungen · CHF {fmt(sum)}
                          </span>
                        </td>
                      </tr>
                    ) : null}
                    {g.rows.map((r) => (
                      <ExpenseLine
                        key={r.id}
                        row={r}
                        selected={selected.has(r.id)}
                        expanded={open === r.id}
                        onToggleSelect={() => toggleOne(r.id)}
                        onToggleOpen={() => setOpen(open === r.id ? null : r.id)}
                        onPatch={(p) => patchRow(r.id, p)}
                        categoryPatch={categoryPatch}
                        renderCategory={renderCategory}
                        catColor={catByName.get(r.category)?.color}
                        tagColor={tagColor}
                        tagList={tagList}
                        subs={Array.from(subSuggestions.get(r.category) ?? [])}
                      />
                    ))}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Mehrfachbearbeitung */}
      {selected.size ? (
        <BulkBar
          count={selected.size}
          sum={selectedSum}
          tagList={tagList}
          renderCategory={renderCategory}
          onClear={() => setSelected(new Set())}
          onSet={(set, label) => bulk({ set }, label)}
          onCategory={(name) => bulk({ set: categoryPatch(name) }, `Kategorie ${name || "entfernt"}`)}
          onAddTag={(t) => bulk({ addTag: t }, `Tag „${t}“ hinzugefügt`)}
          onRemoveTag={(t) => bulk({ removeTag: t }, `Tag „${t}“ entfernt`)}
        />
      ) : null}

      <TagManager
        dialogRef={tagDialog}
        tags={tags}
        tagList={tagList}
        counts={tagCounts}
        onChange={(next, renamed) => {
          setTags(next);
          if (renamed) {
            const [from, to] = renamed;
            setRows((cur) => cur.map((r) => (r.tags.includes(from) ? { ...r, tags: to ? Array.from(new Set(r.tags.map((t) => (t === from ? to : t)))) : r.tags.filter((t) => t !== from) } : r)));
            setTagFilter((cur) => cur.map((t) => (t === from ? to : t)).filter(Boolean) as string[]);
          }
        }}
        onError={(text) => setToast({ text, tone: "error" })}
      />
      <CategoryManager
        dialogRef={catDialog}
        categories={categories}
        totals={new Map(catTotals)}
        onChange={(next, renamed) => {
          setCategories(next);
          if (renamed) {
            const [from, to] = renamed;
            setRows((cur) => cur.map((r) => (r.category === from ? { ...r, category: to } : r)));
            setCatFilter((cur) => cur.map((c) => (c === from ? to : c)).filter(Boolean));
          }
        }}
        onError={(text) => setToast({ text, tone: "error" })}
      />

      <div className="ex-toast-wrap" aria-live="polite">
        {toast ? <p className={`ex-toast ex-toast--${toast.tone}`}>{toast.text}</p> : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

type CategorySelectProps = { value: string; onChange: (v: string) => void; label: string; includeEmpty?: boolean };
type RenderCategory = (p: CategorySelectProps) => React.ReactElement;

function CategorySelect({
  value,
  onChange,
  label,
  includeEmpty = true,
  groups,
  known,
}: CategorySelectProps & { groups: { area: CategoryArea; list: ExpenseCategory[] }[]; known: Map<string, ExpenseCategory> }) {
  return (
    <select className="ex-select" value={value} aria-label={label} onChange={(e) => onChange(e.target.value)}>
      {includeEmpty ? <option value="">Ohne Kategorie</option> : <option value="" disabled>Kategorie …</option>}
      {groups.map((g) => (
        <optgroup key={g.area} label={AREA_LABEL[g.area]}>
          {g.list.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </optgroup>
      ))}
      {value && !known.has(value) ? <option value={value}>{value}</option> : null}
    </select>
  );
}

function ExpenseLine({
  row: r,
  selected,
  expanded,
  onToggleSelect,
  onToggleOpen,
  onPatch,
  categoryPatch,
  renderCategory,
  catColor,
  tagColor,
  tagList,
  subs,
}: {
  row: ExpenseRow;
  selected: boolean;
  expanded: boolean;
  onToggleSelect: () => void;
  onToggleOpen: () => void;
  onPatch: (p: Partial<ExpenseRow>) => void;
  categoryPatch: (name: string) => Partial<ExpenseRow>;
  renderCategory: RenderCategory;
  catColor?: string;
  tagColor: Map<string, string>;
  tagList: string[];
  subs: string[];
}) {
  const [adding, setAdding] = useState(false);
  const [tagDraft, setTagDraft] = useState("");

  const listId = `ex-tags-${r.id}`;
  const subListId = `ex-subs-${r.id}`;

  function addTag(raw: string) {
    const t = raw.trim().slice(0, 40);
    setTagDraft("");
    setAdding(false);
    if (!t || r.tags.includes(t)) return;
    onPatch({ tags: [...r.tags, t] });
  }

  return (
    <>
      <tr className={`ex-row${selected ? " is-selected" : ""}${r.counted ? "" : " is-excluded"}${r.reviewed ? " is-reviewed" : ""}`}>
        <td className="ex-col-check">
          <input type="checkbox" checked={selected} onChange={onToggleSelect} aria-label={`${r.merchant} wählen`} />
        </td>
        <td className="ex-col-date">
          <span className="ex-date">{dateCh(r.booked_on)}</span>
          <span className="ex-source">{r.source}</span>
        </td>
        <td className="ex-col-main">
          <button type="button" className="ex-merchant" onClick={onToggleOpen} aria-expanded={expanded}>
            <span className="ex-merchant-name">{r.merchant || r.description}</span>
            <span className="ex-chevron" aria-hidden="true">
              {expanded ? "▾" : "▸"}
            </span>
          </button>
          <span className="ex-desc" title={r.description}>
            {r.description}
          </span>
          {!r.counted ? <span className="ex-flag">nicht gezählt</span> : null}
          {r.note ? <span className="ex-note-inline">{r.note}</span> : null}
          <div className="ex-tags">
            {r.tags.map((t) => (
              <span key={t} className="ex-tag" style={{ "--tag": tagColor.get(t) ?? "#6f6c66" } as React.CSSProperties}>
                {t}
                <button type="button" className="ex-tag-x" aria-label={`Tag ${t} entfernen`} onClick={() => onPatch({ tags: r.tags.filter((x) => x !== t) })}>
                  ×
                </button>
              </span>
            ))}
            {adding ? (
              <form
                className="ex-tag-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  addTag(tagDraft);
                }}
              >
                <input
                  autoFocus
                  className="ex-tag-input"
                  value={tagDraft}
                  list={listId}
                  placeholder="Tag …"
                  aria-label="Neuer Tag"
                  onChange={(e) => setTagDraft(e.target.value)}
                  onBlur={() => (tagDraft.trim() ? addTag(tagDraft) : setAdding(false))}
                  onKeyDown={(e) => e.key === "Escape" && setAdding(false)}
                />
                <datalist id={listId}>
                  {tagList
                    .filter((t) => !r.tags.includes(t))
                    .map((t) => (
                      <option key={t} value={t} />
                    ))}
                </datalist>
              </form>
            ) : (
              <button type="button" className="ex-tag-add" onClick={() => setAdding(true)} aria-label="Tag hinzufügen">
                <IconPlus size={12} />
              </button>
            )}
          </div>
        </td>
        <td className="ex-col-cat" data-label="Kategorie">
          <div className="ex-catcell">
            <span className="ex-dot" style={{ background: catColor ?? "#cfcac2" }} />
            {renderCategory({ value: r.category, label: "Kategorie", onChange: (v) => onPatch(categoryPatch(v)) })}
          </div>
          <input
            className="ex-sub"
            key={r.subcategory}
            defaultValue={r.subcategory}
            placeholder="Unterkategorie"
            aria-label="Unterkategorie"
            list={subListId}
            onBlur={(e) => e.target.value.trim() !== r.subcategory && onPatch({ subcategory: e.target.value.trim() })}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          />
          <datalist id={subListId}>
            {subs.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </td>
        <td className="ex-col-area">
          <div className="ex-areacell">
          <select className={`ex-pill ex-pill--${r.area}`} value={r.area} aria-label="Bereich" onChange={(e) => onPatch({ area: e.target.value as ExpenseArea })}>
            {AREAS.map((a) => (
              <option key={a} value={a}>
                {AREA_LABEL[a]}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={`ex-cost ex-cost--${r.cost_type}`}
            onClick={() => onPatch({ cost_type: r.cost_type === "fix" ? "variabel" : "fix" })}
            title="Antippen zum Wechseln"
          >
            {COST_LABEL[r.cost_type]}
          </button>
          </div>
        </td>
        <td className="ex-col-amount">
          <span className={`ex-amount${r.amount_chf < 0 ? " is-refund" : ""}`}>{fmt(r.amount_chf)}</span>
          {r.original_currency ? (
            <span className="ex-orig">
              {fmt(r.original_amount ?? 0)} {r.original_currency}
            </span>
          ) : null}
        </td>
        <td className="ex-col-rev">
          <button
            type="button"
            className={`ex-check${r.reviewed ? " is-on" : ""}`}
            aria-pressed={r.reviewed}
            aria-label={r.reviewed ? "Als ungeprüft markieren" : "Als geprüft markieren"}
            onClick={() => onPatch({ reviewed: !r.reviewed })}
          >
            <IconCheck size={14} />
          </button>
        </td>
      </tr>
      {expanded ? (
        <tr className="ex-detail">
          <td colSpan={7}>
            <div className="ex-detail-grid">
              <label className="ap-field">
                <span>Anzeigename</span>
                <input className="ap-input" key={r.merchant} defaultValue={r.merchant} onBlur={(e) => e.target.value.trim() !== r.merchant && onPatch({ merchant: e.target.value.trim() })} />
              </label>
              <label className="ap-field ex-detail-note">
                <span>Notiz</span>
                <input
                  className="ap-input"
                  key={r.note}
                  defaultValue={r.note}
                  placeholder="z. B. Turnier Antwerpen, mit Beleg"
                  onBlur={(e) => e.target.value.trim() !== r.note && onPatch({ note: e.target.value.trim() })}
                />
              </label>
              <label className="ex-toggle">
                <input type="checkbox" checked={r.counted} onChange={(e) => onPatch({ counted: e.target.checked })} />
                <span>Im Budget zählen</span>
              </label>
              <p className="ex-detail-raw">
                <strong>Original:</strong> {r.description} · {r.source}
                {r.original_currency ? ` · ${fmt(r.original_amount ?? 0)} ${r.original_currency}` : ""}
              </p>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------

function BulkBar({
  count,
  sum,
  tagList,
  renderCategory,
  onClear,
  onSet,
  onCategory,
  onAddTag,
  onRemoveTag,
}: {
  count: number;
  sum: number;
  tagList: string[];
  renderCategory: RenderCategory;
  onClear: () => void;
  onSet: (set: Partial<ExpenseRow>, label: string) => void;
  onCategory: (name: string) => void;
  onAddTag: (t: string) => void;
  onRemoveTag: (t: string) => void;
}) {
  const [tag, setTag] = useState("");
  return (
    <div className="ex-bulk" role="region" aria-label="Mehrfachbearbeitung">
      <p className="ex-bulk-count">
        <strong>{count}</strong> gewählt · CHF {fmt(sum)}
      </p>
      <select className="ex-select" value="" aria-label="Bereich setzen" onChange={(e) => e.target.value && onSet({ area: e.target.value as ExpenseArea }, `Bereich ${AREA_LABEL[e.target.value as ExpenseArea]}`)}>
        <option value="">Bereich …</option>
        {AREAS.map((a) => (
          <option key={a} value={a}>
            {AREA_LABEL[a]}
          </option>
        ))}
      </select>
      {renderCategory({ value: "", label: "Kategorie setzen", includeEmpty: false, onChange: onCategory })}
      <select className="ex-select" value="" aria-label="Kostenart setzen" onChange={(e) => e.target.value && onSet({ cost_type: e.target.value as CostType }, COST_LABEL[e.target.value as CostType])}>
        <option value="">Fix / Variabel …</option>
        <option value="fix">Fix</option>
        <option value="variabel">Variabel</option>
      </select>
      <form
        className="ex-bulk-tag"
        onSubmit={(e) => {
          e.preventDefault();
          if (tag.trim()) onAddTag(tag.trim());
          setTag("");
        }}
      >
        <input className="ex-select" value={tag} list="ex-bulk-tags" placeholder="+ Tag" aria-label="Tag hinzufügen" onChange={(e) => setTag(e.target.value)} />
        <datalist id="ex-bulk-tags">
          {tagList.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
      </form>
      <select className="ex-select" value="" aria-label="Tag entfernen" onChange={(e) => e.target.value && onRemoveTag(e.target.value)}>
        <option value="">− Tag …</option>
        {tagList.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
      <button type="button" className="ap-btn ap-btn--secondary ap-btn--sm" onClick={() => onSet({ reviewed: true }, "Geprüft")}>
        <IconCheck size={14} /> Geprüft
      </button>
      <button type="button" className="ap-btn ap-btn--ghost ap-btn--sm" onClick={() => onSet({ counted: false }, "Nicht gezählt")}>
        Nicht zählen
      </button>
      <button type="button" className="ap-btn ap-btn--ghost ap-btn--sm" onClick={() => onSet({ counted: true }, "Gezählt")}>
        Zählen
      </button>
      <button type="button" className="ex-bulk-close" onClick={onClear} aria-label="Auswahl aufheben">
        <IconClose size={16} />
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------

function TagManager({
  dialogRef,
  tags,
  tagList,
  counts,
  onChange,
  onError,
}: {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  tags: ExpenseTag[];
  tagList: string[];
  counts: Map<string, number>;
  onChange: (next: ExpenseTag[], renamed?: [string, string]) => void;
  onError: (t: string) => void;
}) {
  const [name, setName] = useState("");
  const [color, setColor] = useState(PALETTE[0]);
  const [edit, setEdit] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const byName = new Map(tags.map((t) => [t.name, t]));

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    try {
      const res = (await send("/api/admin/expense-tags", "POST", { name: n, color })) as { tag?: ExpenseTag };
      onChange([...tags, res.tag ?? { id: n, name: n, color }]);
      setName("");
      setColor(PALETTE[(PALETTE.indexOf(color) + 1) % PALETTE.length]);
    } catch (err) {
      onError((err as Error).message);
    }
  }
  async function recolor(n: string, c: string) {
    try {
      if (!byName.has(n)) await send("/api/admin/expense-tags", "POST", { name: n, color: c });
      else await send("/api/admin/expense-tags", "PATCH", { name: n, color: c });
      onChange(byName.has(n) ? tags.map((t) => (t.name === n ? { ...t, color: c } : t)) : [...tags, { id: n, name: n, color: c }]);
    } catch (err) {
      onError((err as Error).message);
    }
  }
  async function rename(n: string) {
    const to = editName.trim();
    setEdit(null);
    if (!to || to === n) return;
    try {
      await send("/api/admin/expense-tags", "PATCH", { name: n, newName: to });
      onChange(
        tags.map((t) => (t.name === n ? { ...t, name: to } : t)),
        [n, to],
      );
    } catch (err) {
      onError((err as Error).message);
    }
  }
  async function remove(n: string) {
    if (!window.confirm(`Tag „${n}“ löschen? Er wird aus ${counts.get(n) ?? 0} Buchungen entfernt.`)) return;
    try {
      await send("/api/admin/expense-tags", "DELETE", { name: n });
      onChange(
        tags.filter((t) => t.name !== n),
        [n, ""],
      );
    } catch (err) {
      onError((err as Error).message);
    }
  }

  return (
    <dialog ref={dialogRef} className="ex-dialog" aria-labelledby="ex-tag-title">
      <div className="ex-dialog-head">
        <h2 id="ex-tag-title" className="ex-h2">
          Tags verwalten
        </h2>
        <button type="button" className="ex-bulk-close" onClick={() => dialogRef.current?.close()} aria-label="Schliessen">
          <IconClose size={16} />
        </button>
      </div>
      <form className="ex-dialog-new" onSubmit={create}>
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Farbe" className="ex-color" />
        <input className="ap-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Neuer Tag, z. B. Antwerpen 2026" maxLength={40} />
        <button type="submit" className="ap-btn ap-btn--accent ap-btn--sm">
          <IconPlus size={14} /> Anlegen
        </button>
      </form>
      <ul className="ex-dialog-list">
        {tagList.map((n) => (
          <li key={n}>
            <input type="color" className="ex-color" value={byName.get(n)?.color ?? "#6f6c66"} onChange={(e) => recolor(n, e.target.value)} aria-label={`Farbe ${n}`} />
            {edit === n ? (
              <input
                autoFocus
                className="ap-input"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onBlur={() => rename(n)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") rename(n);
                  if (e.key === "Escape") setEdit(null);
                }}
              />
            ) : (
              <button
                type="button"
                className="ex-dialog-name"
                onClick={() => {
                  setEdit(n);
                  setEditName(n);
                }}
                title="Umbenennen"
              >
                {n}
              </button>
            )}
            <span className="ex-muted">{counts.get(n) ?? 0}×</span>
            <button type="button" className="ex-icon-btn" onClick={() => remove(n)} aria-label={`Tag ${n} löschen`}>
              <IconTrash size={14} />
            </button>
          </li>
        ))}
      </ul>
    </dialog>
  );
}

function CategoryManager({
  dialogRef,
  categories,
  totals,
  onChange,
  onError,
}: {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  categories: ExpenseCategory[];
  totals: Map<string, { amount: number; count: number }>;
  onChange: (next: ExpenseCategory[], renamed?: [string, string]) => void;
  onError: (t: string) => void;
}) {
  const [name, setName] = useState("");
  const [area, setArea] = useState<CategoryArea>("golf");
  const [color, setColor] = useState(PALETTE[1]);
  const [edit, setEdit] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    try {
      const res = (await send("/api/admin/expense-categories", "POST", { name: n, area, color })) as { category?: ExpenseCategory };
      onChange([...categories, res.category ?? { id: n, name: n, area, color, sort: 9999 }]);
      setName("");
    } catch (err) {
      onError((err as Error).message);
    }
  }
  async function update(c: ExpenseCategory, set: Partial<ExpenseCategory>) {
    try {
      await send("/api/admin/expense-categories", "PATCH", { name: c.name, ...set });
      onChange(categories.map((x) => (x.name === c.name ? { ...x, ...set } : x)));
    } catch (err) {
      onError((err as Error).message);
    }
  }
  async function rename(c: ExpenseCategory) {
    const to = editName.trim();
    setEdit(null);
    if (!to || to === c.name) return;
    try {
      await send("/api/admin/expense-categories", "PATCH", { name: c.name, newName: to });
      onChange(
        categories.map((x) => (x.name === c.name ? { ...x, name: to } : x)),
        [c.name, to],
      );
    } catch (err) {
      onError((err as Error).message);
    }
  }
  async function remove(c: ExpenseCategory) {
    const n = totals.get(c.name)?.count ?? 0;
    if (!window.confirm(`Kategorie „${c.name}“ löschen?${n ? ` ${n} Buchungen werden „ohne Kategorie“.` : ""}`)) return;
    try {
      await send("/api/admin/expense-categories", "DELETE", { name: c.name });
      onChange(
        categories.filter((x) => x.name !== c.name),
        [c.name, ""],
      );
    } catch (err) {
      onError((err as Error).message);
    }
  }

  return (
    <dialog ref={dialogRef} className="ex-dialog" aria-labelledby="ex-cat-title">
      <div className="ex-dialog-head">
        <h2 id="ex-cat-title" className="ex-h2">
          Kategorien
        </h2>
        <button type="button" className="ex-bulk-close" onClick={() => dialogRef.current?.close()} aria-label="Schliessen">
          <IconClose size={16} />
        </button>
      </div>
      <p className="ex-muted ex-dialog-hint">Wählst du in einer Buchung eine Kategorie, wird der Bereich automatisch mitgesetzt. „Nicht gezählt“ nimmt die Buchung aus dem Budget.</p>
      <form className="ex-dialog-new" onSubmit={create}>
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Farbe" className="ex-color" />
        <input className="ap-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Neue Kategorie" maxLength={60} />
        <select className="ex-select" value={area} onChange={(e) => setArea(e.target.value as CategoryArea)} aria-label="Bereich">
          {CAT_AREAS.map((a) => (
            <option key={a} value={a}>
              {AREA_LABEL[a]}
            </option>
          ))}
        </select>
        <button type="submit" className="ap-btn ap-btn--accent ap-btn--sm">
          <IconPlus size={14} /> Anlegen
        </button>
      </form>
      {CAT_AREAS.map((a) => {
        const list = categories.filter((c) => c.area === a);
        if (!list.length) return null;
        return (
          <div key={a} className="ex-dialog-group">
            <p className="ex-dialog-group-label">{AREA_LABEL[a]}</p>
            <ul className="ex-dialog-list">
              {list.map((c) => (
                <li key={c.id}>
                  <input type="color" className="ex-color" value={c.color} onChange={(e) => update(c, { color: e.target.value })} aria-label={`Farbe ${c.name}`} />
                  {edit === c.name ? (
                    <input
                      autoFocus
                      className="ap-input"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onBlur={() => rename(c)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") rename(c);
                        if (e.key === "Escape") setEdit(null);
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      className="ex-dialog-name"
                      onClick={() => {
                        setEdit(c.name);
                        setEditName(c.name);
                      }}
                      title="Umbenennen"
                    >
                      {c.name}
                    </button>
                  )}
                  <select className="ex-select ex-select--sm" value={c.area} onChange={(e) => update(c, { area: e.target.value as CategoryArea })} aria-label={`Bereich ${c.name}`}>
                    {CAT_AREAS.map((x) => (
                      <option key={x} value={x}>
                        {AREA_LABEL[x]}
                      </option>
                    ))}
                  </select>
                  <span className="ex-muted ex-num">{fmt(totals.get(c.name)?.amount ?? 0)}</span>
                  <button type="button" className="ex-icon-btn" onClick={() => remove(c)} aria-label={`Kategorie ${c.name} löschen`}>
                    <IconTrash size={14} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </dialog>
  );
}
