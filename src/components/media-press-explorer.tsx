"use client";

import { useMemo, useState } from "react";
import {
  pressStats,
  type EnrichedPressItem,
  type PressOutlet,
  type PressOutletId,
} from "@/content/media-press";

type FilterId = "all" | PressOutletId;

const FILTER_ALL: FilterId = "all";
/** So viele Einträge zeigt ein Jahr zuerst */
const FIRST = 5;

type Props = {
  items: EnrichedPressItem[];
  outlets: PressOutlet[];
};

type YearGroup = {
  key: string;
  label: string;
  items: EnrichedPressItem[];
};

function groupByYear(items: EnrichedPressItem[]): YearGroup[] {
  const groups: YearGroup[] = [];
  const byKey = new Map<string, YearGroup>();
  for (const item of items) {
    const key = item.sortYear > 0 ? String(item.sortYear) : "ohne";
    let g = byKey.get(key);
    if (!g) {
      g = { key, label: item.sortYear > 0 ? String(item.sortYear) : "Ohne Jahr", items: [] };
      byKey.set(key, g);
      groups.push(g);
    }
    g.items.push(item);
  }
  return groups;
}

export function MediaPressExplorer({ items, outlets }: Props) {
  const [filter, setFilter] = useState<FilterId>(FILTER_ALL);

  const [openYears, setOpenYears] = useState<string[]>([]);

  const stats = useMemo(() => pressStats(items), [items]);

  const visible = useMemo(() => {
    if (filter === FILTER_ALL) return items;
    return items.filter((i) => i.outletId === filter);
  }, [items, filter]);

  const groups = useMemo(() => groupByYear(visible), [visible]);

  const countsByOutlet = useMemo(() => {
    const m = new Map<PressOutletId, number>();
    for (const o of outlets) m.set(o.id, 0);
    for (const i of items) m.set(i.outletId, (m.get(i.outletId) ?? 0) + 1);
    return m;
  }, [items, outlets]);

  const chips: { id: FilterId; label: string; count: number; description?: string }[] = [
    { id: FILTER_ALL, label: "Alle", count: items.length },
    ...outlets
      .map((o) => ({ id: o.id as FilterId, label: o.label, count: countsByOutlet.get(o.id) ?? 0, description: o.description }))
      .filter((c) => c.count > 0),
  ];

  const activeLabel = chips.find((c) => c.id === filter)?.label ?? "Alle";

  return (
    <div className="mg-press-explorer">
      <dl className="mg-press-stats" aria-label="Überblick Medien">
        <div className="mg-stat mg-press-stats__item">
          <dt className="mg-stat__label">Einträge</dt>
          <dd className="mg-stat__value mg-press-stats__value">{stats.articleCount}</dd>
        </div>
        <div className="mg-stat mg-press-stats__item">
          <dt className="mg-stat__label">Quellen</dt>
          <dd className="mg-stat__value mg-press-stats__value">{stats.outletCount}</dd>
        </div>
        <div className="mg-stat mg-press-stats__item">
          <dt className="mg-stat__label">Jahre</dt>
          <dd className="mg-stat__value mg-press-stats__value">{stats.yearSpan}</dd>
        </div>
      </dl>

      <div className="mg-press-filter">
        <p className="mg-press-filter__label" id="press-filter-label">
          Nach Quelle filtern
        </p>
          <div className="mg-press-filter__scroller">
            <div className="mg-press-filter__chips" role="group" aria-labelledby="press-filter-label">
              {chips.map((c) => {
                const active = filter === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className="mg-press-chip"
                    data-active={active ? "true" : undefined}
                    aria-pressed={active}
                    title={c.description || undefined}
                    onClick={() => setFilter(c.id)}
                  >
                    <span className="mg-press-chip__label">{c.label}</span>
                    <span className="mg-press-chip__count">{c.count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        <p className="mg-press-filter__hint" aria-live="polite">
          {visible.length === items.length
            ? `${items.length} Artikel und Profile`
            : `${visible.length} von ${items.length} Einträgen, ${activeLabel}`}
        </p>
      </div>

      <div className="mg-press-archive">
        {groups.map((g) => {
          const open = openYears.includes(g.key) || g.items.length <= FIRST + 1;
          const shown = open ? g.items : g.items.slice(0, FIRST);
          return (
            <section key={g.key} className="mg-press-year" aria-labelledby={`press-year-${g.key}`}>
              <h3 id={`press-year-${g.key}`} className="mg-press-year__label">
                <span className="mg-press-year__num">{g.label}</span>
              </h3>
              <div>
                <ul className="mg-press-list">
                  {shown.map((item) => (
                    <li key={item.href} className="mg-press-list__item">
                      <a href={item.href} className="mg-press-row" target="_blank" rel="noopener noreferrer">
                        <span className="mg-press-row__meta">
                          <span className="mg-press-row__outlet">{item.outletLabel}</span>
                          {item.period && item.period !== String(item.sortYear) ? (
                            <span className="mg-press-row__period">{item.period}</span>
                          ) : null}
                        </span>
                        <span className="mg-press-row__main">
                          <span className="mg-press-row__title">{item.title}</span>
                          {item.dek ? <span className="mg-press-row__dek">{item.dek}</span> : null}
                        </span>
                        <span className="mg-sr-only"> (öffnet in neuem Fenster)</span>
                      </a>
                    </li>
                  ))}
                </ul>
                {open ? null : (
                  <button type="button" className="mg-btn mg-btn--ghost mg-press-year__more" onClick={() => setOpenYears((o) => [...o, g.key])}>
                    Alle {g.items.length} aus {g.label}
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
