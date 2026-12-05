"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { IconClose, IconDownload, IconPlus, IconTrash } from "@/components/admin/admin-icons";
import { dateCh } from "@/components/admin/admin-ui";
import { AdminPageHeader } from "@/components/admin/ui/admin-page-header";
import { EMPTY_PHOTO, FORMAT_SIZE, SAFE, STORY_EXAMPLE, StoryPage, storyCss, type StoryData, type StoryFormat, type StoryPhoto } from "./story-slides";

export type PrizeOption = { id: string; tournament: string; tour: string | null; event_date: string; placement: string | null; amount_chf: number };

/** Vorbefüllung aus Kalender oder Preisgeld. source merkt sich, für welches Turnier der Entwurf ist. */
export type StoryPrefill = Pick<StoryData, "tournament" | "tour" | "place" | "dates" | "result" | "resultLabel" | "prize"> & { source: string };

type Draft = StoryData & { source?: string };

const DRAFT_KEY = "mg-story-draft-v1";
const PAGES = [1, 2, 3] as const;
const PAGE_NAME = { 1: "Resultat", 2: "Zahlen", 3: "Kulissen" } as const;

/** Bild im Browser verkleinern (max. 1800 px), damit Vorschau und Export schnell bleiben. */
async function compress(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const s = Math.min(1, 1800 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * s);
    c.height = Math.round(img.height * s);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.86);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Gespeicherten Entwurf laden. Mit Vorbefüllung: denselben Turnier-Entwurf weiterführen, sonst frisch mit den Turnierdaten starten. */
function loadDraft(prefill: StoryPrefill | null): Draft {
  let d: Draft | null = null;
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) d = JSON.parse(raw) as Draft;
  } catch {
    d = null;
  }
  if (prefill) {
    if (d && d.source === prefill.source) return { ...STORY_EXAMPLE, ...d, photos: (d.photos ?? STORY_EXAMPLE.photos) as StoryData["photos"] };
    const { source, ...fields } = prefill;
    return { ...STORY_EXAMPLE, ...fields, source, photos: [{ ...EMPTY_PHOTO }, { ...EMPTY_PHOTO }, { ...EMPTY_PHOTO }] };
  }
  return d ? { ...STORY_EXAMPLE, ...d, photos: (d.photos ?? STORY_EXAMPLE.photos) as StoryData["photos"] } : STORY_EXAMPLE;
}

function loadDraftFresh(prefill: StoryPrefill): Draft {
  const { source, ...fields } = prefill;
  return { ...STORY_EXAMPLE, ...fields, source, photos: [{ ...EMPTY_PHOTO }, { ...EMPTY_PHOTO }, { ...EMPTY_PHOTO }] };
}

export function StoryCreator({ gallery, prizes, prefill = null }: { gallery: string[]; prizes: PrizeOption[]; prefill?: StoryPrefill | null }) {
  const router = useRouter();
  const [data, setData] = useState<Draft>(STORY_EXAMPLE);
  const [ready, setReady] = useState(false);
  const [page, setPage] = useState<1 | 2 | 3>(1);
  const [format, setFormat] = useState<StoryFormat>("story");
  const [showSafe, setShowSafe] = useState(true);
  const size = FORMAT_SIZE[format];
  const [picker, setPicker] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.28);

  // Entwurf laden (einmal) und speichern; hochgeladene Bilder bleiben nur in dieser Sitzung
  useEffect(() => {
    const t = setTimeout(() => {
      setData(loadDraft(prefill));
      setReady(true);
    }, 0);
    return () => clearTimeout(t);
  }, [prefill]);
  useEffect(() => {
    if (!ready) return;
    try {
      const light = { ...data, photos: data.photos.map((p) => (p.src.startsWith("data:") ? { ...p, src: "" } : p)) };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(light));
    } catch {
      // Speicher voll oder gesperrt: nur nicht speichern
    }
  }, [data, ready]);

  // Vorschau an die Breite anpassen: drei Seiten nebeneinander
  useEffect(() => {
    const el = stripRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const cols = w < 640 ? 1 : 3;
      setScale(Math.min(0.34, (w - (cols - 1) * 16) / cols / 1080));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const set = <K extends keyof StoryData>(k: K, v: StoryData[K]) => setData((d) => ({ ...d, [k]: v }));
  const setPhoto = (i: number, p: Partial<StoryPhoto>) =>
    setData((d) => {
      const photos = [...d.photos] as StoryData["photos"];
      photos[i] = { ...photos[i], ...p };
      return { ...d, photos };
    });

  /** Turnier aus den Preisgeldern wählen: lädt die Seite mit Kalender- und Preisgeld-Daten vorbefüllt */
  function fromPrize(id: string) {
    if (id) router.push(`/admin/posts/story?prize=${id}`);
  }

  async function download(pages: (1 | 2 | 3)[], fmts: StoryFormat[] = [format]) {
    setMsg(null);
    const jobs = fmts.flatMap((fm) => pages.map((n) => ({ fm, n })));
    for (const { fm, n } of jobs) {
      if (fmts.length > 1 || fm !== format) {
        setFormat(fm);
        await new Promise((r) => setTimeout(r, 200));
      }
      setBusy(`${FORMAT_SIZE[fm].label}, Seite ${n} wird erstellt …`);
      try {
        const el = document.querySelector(`[data-story-page="${n}"] .st`);
        if (!el) throw new Error("Vorschau nicht gefunden.");
        const res = await fetch("/api/admin/story/png", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ html: el.outerHTML, page: n, name: data.tournament }),
        });
        if (!res.ok) {
          const j = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(j.error ?? "PNG konnte nicht erstellt werden.");
        }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = res.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ?? `${fm}-${n}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
      } catch (e) {
        setMsg({ kind: "err", text: e instanceof Error ? e.message : "PNG konnte nicht erstellt werden." });
        setBusy(null);
        return;
      }
    }
    setBusy(null);
    setFormat(format);
    setMsg({ kind: "ok", text: `${jobs.length} PNG heruntergeladen (${fmts.map((x) => `${FORMAT_SIZE[x].label}: ${FORMAT_SIZE[x].w} × ${FORMAT_SIZE[x].h} px`).join(", ")}).` });
  }

  const photoIdx = page - 1;
  const photo = data.photos[photoIdx];

  return (
    <div className="ap-page sc-page">
      <style>{storyCss()}</style>
      <AdminPageHeader
        eyebrow="Posts"
        title="Post-Creator"
        description="Pro Turnier drei Seiten im Branding (Resultat, Zahlen, Kulissen), als Instagram-Story und als Feed-Karussell. Inhalt anpassen, als PNG herunterladen, posten."
        actions={
          <>
            <button type="button" className="ap-btn ap-btn--ghost" onClick={() => { setData(prefill ? loadDraftFresh(prefill) : STORY_EXAMPLE); setPage(1); }}>
              Neu beginnen
            </button>
            <button type="button" className="ap-btn ap-btn--secondary" disabled={Boolean(busy)} onClick={() => download([1, 2, 3])}>
              <IconDownload size={16} /> 3 × {size.label}
            </button>
            <button type="button" className="ap-btn ap-btn--primary" disabled={Boolean(busy)} onClick={() => download([1, 2, 3], ["story", "feed"])}>
              <IconDownload size={16} /> Alles: Story + Feed
            </button>
          </>
        }
      />

      <div className="sc-format">
        <div className="ap-segment" role="group" aria-label="Format">
          {(["story", "feed"] as StoryFormat[]).map((fm) => (
            <button key={fm} type="button" className="ap-segment-btn" aria-pressed={format === fm} onClick={() => setFormat(fm)}>
              {FORMAT_SIZE[fm].label}
            </button>
          ))}
        </div>
        <span className="ap-hint">{size.w} × {size.h} px · {format === "story" ? "für Instagram Stories" : "für den Feed als Karussell mit drei Bildern"}</span>
        <label className="fin-check">
          <input type="checkbox" id="sc-safe" checked={showSafe} onChange={(e) => setShowSafe(e.target.checked)} /> Safe Areas zeigen
        </label>
      </div>
      {showSafe ? (
        <p className="sc-safe-note">
          {format === "story"
            ? `Schraffiert: hier liegen Profilzeile, Fortschrittsbalken und Antwortfeld von Instagram (oben ${SAFE.story.top} px, unten ${SAFE.story.bottom} px). Text und Logo bleiben innerhalb der gestrichelten Linie. Nur Vorschau, nicht im PNG.`
            : `Schraffiert: diesen Rand schneidet Instagram im Profilraster (3:4) ab. Text und Logo bleiben innerhalb der gestrichelten Linie (${SAFE.feed.side} px Rand). Nur Vorschau, nicht im PNG.`}
        </p>
      ) : null}

      {/* Vorschau: drei Seiten nebeneinander */}
      <section className="sc-strip" ref={stripRef} aria-label="Vorschau">
        {PAGES.map((n) => (
          <div key={n} className={`sc-frame${page === n ? " is-on" : ""}`}>
            <button type="button" className="sc-phone" style={{ width: size.w * scale, height: size.h * scale }} onClick={() => setPage(n)} aria-label={`Seite ${n} bearbeiten`}>
              <div data-story-page={n} style={{ transform: `scale(${scale})`, transformOrigin: "0 0", width: size.w, height: size.h }}>
                <StoryPage data={data} page={n} format={format} />
              </div>
              {showSafe ? <SafeOverlay format={format} /> : null}
            </button>
            <div className="sc-frame-foot">
              <span>{n} · {PAGE_NAME[n]}</span>
              <button type="button" className="ap-btn ap-btn--secondary ap-btn--sm" disabled={Boolean(busy)} onClick={() => download([n])}>
                <IconDownload size={14} /> PNG
              </button>
            </div>
          </div>
        ))}
      </section>
      {busy || msg ? <p className={`sc-status${msg?.kind === "err" ? " is-err" : ""}`} role="status">{busy ?? msg?.text}</p> : null}

      {/* Editor */}
      <section className="ap-card sc-editor">
        <div className="ap-tabs" aria-label="Seite bearbeiten">
          {PAGES.map((n) => (
            <button key={n} type="button" className="ap-tab" aria-pressed={page === n} onClick={() => setPage(n)}>
              {n} · {PAGE_NAME[n]}
            </button>
          ))}
        </div>

        <div className="sc-cols">
          {/* Foto */}
          <div className="sc-photo">
            <p className="sc-h">Foto Seite {page}</p>
            <div className="sc-thumb" style={{ backgroundImage: photo.src ? `url("${photo.src}")` : undefined, backgroundPosition: `${photo.x}% ${photo.y}%` }}>
              {photo.src ? null : <span>Noch kein Foto</span>}
            </div>
            <div className="sc-row">
              <button type="button" className="ap-btn ap-btn--secondary ap-btn--sm" onClick={() => setPicker(photoIdx)}>Aus Galerie</button>
              <label className="ap-btn ap-btn--secondary ap-btn--sm sc-upload">
                Hochladen
                <input type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPhoto(photoIdx, { src: await compress(f), x: 50, y: 40, zoom: 1 }); e.target.value = ""; }} />
              </label>
              {photo.src ? <button type="button" className="ap-icon-btn" aria-label="Foto entfernen" onClick={() => setPhoto(photoIdx, { ...EMPTY_PHOTO })}><IconTrash size={16} /></button> : null}
            </div>
            <label className="sc-range">Ausschnitt seitlich<input type="range" min={0} max={100} value={photo.x} onChange={(e) => setPhoto(photoIdx, { x: Number(e.target.value) })} /></label>
            <label className="sc-range">Ausschnitt Höhe<input type="range" min={0} max={100} value={photo.y} onChange={(e) => setPhoto(photoIdx, { y: Number(e.target.value) })} /></label>
            <label className="sc-range">Zoom<input type="range" min={1} max={2} step={0.05} value={photo.zoom} onChange={(e) => setPhoto(photoIdx, { zoom: Number(e.target.value) })} /></label>
            <p className="ap-hint">Nur Fotos, auf denen keine anderen Personen erkennbar sind.</p>
          </div>

          {/* Inhalt */}
          <div className="sc-fields">
            {page === 1 ? (
              <>
                {prizes.length ? (
                  <label className="ap-field sc-full">
                    <span className="ap-label">Aus Preisgeldern übernehmen</span>
                    <select className="ap-select" id="sc-prize" defaultValue="" onChange={(e) => fromPrize(e.target.value)}>
                      <option value="">Turnier wählen …</option>
                      {prizes.map((p) => <option key={p.id} value={p.id}>{dateCh(p.event_date)} · {p.tournament}{p.placement ? ` · ${p.placement}` : ""}</option>)}
                    </select>
                  </label>
                ) : null}
                <Field id="sc-t" label="Turniername" value={data.tournament} onChange={(v) => set("tournament", v)} full />
                <Field id="sc-tour" label="Tour" value={data.tour} onChange={(v) => set("tour", v)} />
                <Field id="sc-dates" label="Datum" value={data.dates} onChange={(v) => set("dates", v)} placeholder="14.–16. Mai 2026" />
                <Field id="sc-place" label="Ort" value={data.place} onChange={(v) => set("place", v)} full />
                <Field id="sc-res" label="Resultat" value={data.result} onChange={(v) => set("result", v)} placeholder="1, T4, Cut" />
                <Field id="sc-rl" label="Zeile neben dem Resultat" value={data.resultLabel} onChange={(v) => set("resultLabel", v)} placeholder="Sieg im Playoff" />
                <div className="sc-full">
                  <span className="ap-label">Runden</span>
                  <div className="sc-rounds">
                    {data.rounds.map((r, i) => (
                      <input key={i} className="ap-input" id={`sc-r${i}`} inputMode="numeric" aria-label={`Runde ${i + 1}`} placeholder={`R${i + 1}`} value={r} onChange={(e) => set("rounds", data.rounds.map((x, j) => (j === i ? e.target.value : x)))} />
                    ))}
                  </div>
                </div>
                <Field id="sc-par" label="Total zu Par" value={data.toPar} onChange={(v) => set("toPar", v)} placeholder="−11" />
                <Field id="sc-parv" label="Par des Platzes" value={String(data.par)} onChange={(v) => set("par", Number(v) || 72)} />
                <Field id="sc-prize-v" label="Preisgeld (leer = nicht zeigen)" value={data.prize} onChange={(v) => set("prize", v)} full />
              </>
            ) : page === 2 ? (
              <>
                <Field id="sc-st" label="Titel" value={data.statsTitle} onChange={(v) => set("statsTitle", v)} full />
                {data.stats.map((s, i) => (
                  <div key={i} className="sc-pair sc-full">
                    <input className="ap-input" id={`sc-sv${i}`} aria-label={`Zahl ${i + 1}`} placeholder="Zahl" value={s.value} onChange={(e) => set("stats", data.stats.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
                    <input className="ap-input" id={`sc-sl${i}`} aria-label={`Beschriftung ${i + 1}`} placeholder="Beschriftung" value={s.label} onChange={(e) => set("stats", data.stats.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                    <button type="button" className="ap-icon-btn" aria-label="Zahl entfernen" onClick={() => set("stats", data.stats.filter((_, j) => j !== i))}><IconClose size={16} /></button>
                  </div>
                ))}
                {data.stats.length < 4 ? <button type="button" className="ap-btn ap-btn--ghost ap-btn--sm" onClick={() => set("stats", [...data.stats, { value: "", label: "" }])}><IconPlus size={14} /> Zahl</button> : null}
                <Field id="sc-sn" label="Fusszeile" value={data.statsNote} onChange={(v) => set("statsNote", v)} full />
                <p className="ap-hint sc-full">Das Runden-Diagramm entsteht automatisch aus den Runden auf Seite 1 (rot = unter Par).</p>
              </>
            ) : (
              <>
                <Field id="sc-it" label="Titel" value={data.insideTitle} onChange={(v) => set("insideTitle", v)} full />
                {data.points.map((p, i) => (
                  <div key={i} className="sc-point sc-full">
                    <input className="ap-input" id={`sc-pt${i}`} aria-label={`Punkt ${i + 1} Titel`} placeholder={`Punkt ${i + 1}`} value={p.title} onChange={(e) => set("points", data.points.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
                    <textarea className="ap-textarea" id={`sc-px${i}`} aria-label={`Punkt ${i + 1} Text`} rows={2} placeholder="Ein bis zwei Sätze" value={p.text} onChange={(e) => set("points", data.points.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />
                  </div>
                ))}
                <Field id="sc-cta" label="Aufruf" value={data.cta} onChange={(v) => set("cta", v)} full />
                <Field id="sc-next" label="Ausblick (leer = nicht zeigen)" value={data.next} onChange={(v) => set("next", v)} placeholder="Nächstes Turnier: …" full />
              </>
            )}
          </div>
        </div>
      </section>

      {picker != null ? (
        <div className="ap-dialog-backdrop" role="presentation" onClick={() => setPicker(null)}>
          <div className="ap-dialog sc-gallery" role="dialog" aria-modal="true" aria-label="Foto wählen" onClick={(e) => e.stopPropagation()}>
            <div className="sc-gallery-head">
              <h2 className="ap-card-title">Foto für Seite {picker + 1}</h2>
              <button type="button" className="ap-icon-btn" aria-label="Schliessen" onClick={() => setPicker(null)}><IconClose size={18} /></button>
            </div>
            <div className="sc-gallery-grid">
              {gallery.map((src) => (
                <button key={src} type="button" onClick={() => { setPhoto(picker, { src, x: 50, y: 40, zoom: 1 }); setPicker(null); }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Instagram-Zonen über der Vorschau (liegt ausserhalb von .st, landet also nie im PNG) */
function SafeOverlay({ format }: { format: StoryFormat }) {
  const { w, h } = FORMAT_SIZE[format];
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  if (format === "story") {
    return (
      <span className="sc-safe" aria-hidden="true">
        <i className="sc-safe-zone" style={{ top: 0, height: pct(SAFE.story.top - 24, h) }} />
        <i className="sc-safe-zone" style={{ bottom: 0, height: pct(SAFE.story.bottom - 24, h) }} />
        <b className="sc-safe-box" style={{ top: pct(SAFE.story.top, h), bottom: pct(SAFE.story.bottom, h), left: pct(SAFE.story.side, w), right: pct(SAFE.story.side, w) }} />
      </span>
    );
  }
  const crop = (w - (h * 3) / 4) / 2; // 3:4-Ausschnitt im Profilraster
  return (
    <span className="sc-safe" aria-hidden="true">
      <i className="sc-safe-zone" style={{ left: 0, top: 0, bottom: 0, width: pct(crop, w) }} />
      <i className="sc-safe-zone" style={{ left: "auto", right: 0, top: 0, bottom: 0, width: pct(crop, w) }} />
      <b className="sc-safe-box" style={{ top: pct(SAFE.feed.side, h), bottom: pct(SAFE.feed.side, h), left: pct(SAFE.feed.side, w), right: pct(SAFE.feed.side, w) }} />
    </span>
  );
}

function Field({ id, label, value, onChange, placeholder, full = false }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string; full?: boolean }) {
  return (
    <label className={`ap-field${full ? " sc-full" : ""}`} htmlFor={id}>
      <span className="ap-label">{label}</span>
      <input className="ap-input" id={id} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
