/**
 * Turnier-Story in drei Seiten (1080×1920), im Branding Gilardi Golf.
 * Reine Komponenten ohne Hooks: dieselben Seiten laufen in der Live-Vorschau (Browser)
 * und beim PNG-Export (Server, renderToStaticMarkup + Chromium). So sieht das PNG genau aus wie die Vorschau.
 */
import { MgLogo } from "@/components/brand/mg-logo";

export type StoryPhoto = { src: string; x: number; y: number; zoom: number };
export type StoryStat = { value: string; label: string };
export type StoryPoint = { title: string; text: string };

export type StoryData = {
  tournament: string;
  tour: string;
  place: string;
  dates: string;
  result: string; // z. B. "T4" oder "Sieg"
  resultLabel: string; // z. B. "Rang"
  toPar: string; // z. B. "−12"
  par: number;
  rounds: string[]; // bis 4 Runden, z. B. ["68", "66"]
  prize: string; // optional, z. B. "CHF 4’200"
  statsTitle: string;
  stats: StoryStat[];
  statsNote: string;
  insideTitle: string;
  points: StoryPoint[];
  cta: string;
  next: string;
  photos: [StoryPhoto, StoryPhoto, StoryPhoto];
};

export type StoryFormat = "story" | "feed";
/** Instagram: Story 9:16, Feed 4:5 (grösste Fläche im Feed) */
export const FORMAT_SIZE: Record<StoryFormat, { w: number; h: number; label: string }> = {
  story: { w: 1080, h: 1920, label: "Story 9:16" },
  feed: { w: 1080, h: 1350, label: "Feed 4:5" },
};
/** Instagram-Safe-Areas in px: Story ohne Profilzeile oben und Antwortfeld unten, Feed mit Reserve für den 3:4-Ausschnitt im Profil */
export const SAFE = { story: { top: 264, bottom: 344, side: 80 }, feed: { side: 88 } } as const;
export const STORY_W = 1080;
export const STORY_H = 1920;

export const EMPTY_PHOTO: StoryPhoto = { src: "", x: 50, y: 40, zoom: 1 };

/** Startwerte: Struktur steht, Zahlen trägst du selbst ein (nichts erfunden). */
export const STORY_EXAMPLE: StoryData = {
  tournament: "",
  tour: "",
  place: "",
  dates: "",
  result: "",
  resultLabel: "Rang",
  toPar: "",
  par: 72,
  rounds: ["", "", "", ""],
  prize: "",
  statsTitle: "Die Woche in Zahlen",
  stats: [
    { value: "–", label: "Birdies" },
    { value: "–", label: "Fairways getroffen" },
    { value: "–", label: "Greens in Regulation" },
    { value: "–", label: "Putts pro Runde" },
  ],
  statsNote: "Eigene Auswertung",
  insideTitle: "Hinter den Kulissen",
  points: [
    { title: "Was gut lief", text: "" },
    { title: "Der Schlüsselmoment", text: "" },
    { title: "Das nehme ich mit", text: "" },
  ],
  cta: "Werde Teil meines Wegs auf maurogilardi.ch",
  next: "",
  photos: [{ ...EMPTY_PHOTO }, { ...EMPTY_PHOTO }, { ...EMPTY_PHOTO }],
};

/** Schriften: im Browser aus /public, auf dem Server als data:-URL. */
export function storyCss(fontRegular = "/brand-assets/fonts/PlayfairDisplay-Regular.ttf", fontBold = "/brand-assets/fonts/PlayfairDisplay-Bold.ttf") {
  return `
@font-face{font-family:"MG Display";src:url("${fontRegular}") format("truetype");font-weight:400;font-display:block}
@font-face{font-family:"MG Display";src:url("${fontBold}") format("truetype");font-weight:700;font-display:block}
/* Raster 8 px. Safe Areas: Story oben ${SAFE.story.top} / unten ${SAFE.story.bottom} / seitlich ${SAFE.story.side} px,
   Feed rundum ${SAFE.feed.side} px (deckt den 3:4-Ausschnitt im Profilraster ab). Fotos dürfen randlos laufen, Text und Logo nie. */
.st{--red:#d71920;--ink:#121314;--cream:#f2efe9;--muted:#5c5a55;--pt:${SAFE.story.top}px;--pb:${SAFE.story.bottom}px;--px:${SAFE.story.side}px;--r:32px;position:relative;width:1080px;height:1920px;overflow:hidden;font-family:"MG Display",Georgia,serif;color:#fff;background:var(--ink);-webkit-font-smoothing:antialiased;box-sizing:border-box;text-align:left;line-height:1.2}
.st.is-feed{height:1350px;--pt:${SAFE.feed.side}px;--pb:${SAFE.feed.side}px;--px:${SAFE.feed.side}px;--r:28px}
.st *{box-sizing:border-box;margin:0}
.st-in{position:absolute;inset:0;padding:var(--pt) var(--px) var(--pb);display:flex;flex-direction:column;z-index:3}
.st-photo{position:absolute;inset:0;overflow:hidden;background:radial-gradient(120% 80% at 70% 20%,#34363a,#121314)}
.st-photo img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.st-photo-empty{position:absolute;inset:0;display:grid;place-items:center;color:rgba(255,255,255,.3);font-size:36px}
.st-seg{position:absolute;top:32px;left:24px;right:24px;display:flex;gap:8px;z-index:5}
.st-seg i{flex:1;height:5px;border-radius:3px;background:rgba(255,255,255,.32)}
.st-seg i.on{background:#fff}
.st2 .st-seg i{background:rgba(18,19,20,.16)}.st2 .st-seg i.on{background:var(--ink)}
.st-top{display:flex;align-items:center;justify-content:space-between;height:56px;flex:none}
.st-brand{display:flex;align-items:center;gap:20px}
.st-logo{width:112px;color:inherit}
.st-brand span{font-size:24px;letter-spacing:.32em}
.st-page{font-size:24px;letter-spacing:.2em;opacity:.7}
.st-chip{display:inline-flex;align-items:center;gap:12px;height:56px;padding:0 24px;border-radius:999px;background:var(--red);color:#fff;font-size:26px;font-weight:700;letter-spacing:.04em;align-self:flex-start;white-space:nowrap}
.st-chip i{width:10px;height:10px;border-radius:50%;background:#fff}
.st-chip.is-glass{background:rgba(255,255,255,.14);border:2px solid rgba(255,255,255,.24);backdrop-filter:blur(16px)}
.st-kicker{display:flex;align-items:center;gap:16px;font-size:24px;letter-spacing:.32em;color:rgba(255,255,255,.85)}
.st-kicker::before{content:"";width:56px;height:4px;border-radius:2px;background:var(--red)}
.st-swipe{position:absolute;right:var(--px);bottom:calc(var(--pb) - 4px);z-index:4;display:flex;align-items:center;gap:12px;font-size:22px;letter-spacing:.24em;opacity:.75}
.st-swipe b{font-size:32px;line-height:1}
.st-ghost{position:absolute;z-index:2;font-weight:700;line-height:.8;color:transparent;-webkit-text-stroke:3px rgba(255,255,255,.18);letter-spacing:-.05em;pointer-events:none;white-space:nowrap}

/* ——— Seite 1: Resultat ——— */
.st1 .st-shade{position:absolute;inset:0;z-index:1;background:linear-gradient(180deg,rgba(18,19,20,.55) 0%,rgba(18,19,20,0) 18%,rgba(18,19,20,0) 36%,rgba(18,19,20,.72) 58%,rgba(18,19,20,.96) 82%,#121314 100%)}
.st1 .st-ghost{right:-24px;top:360px;font-size:760px}
.st1-body{margin-top:auto;display:flex;flex-direction:column;gap:24px}
.st1-result{display:flex;align-items:flex-end;gap:24px}
.st1-rank{display:inline-flex;align-items:baseline;font-size:272px;line-height:.74;font-weight:700;letter-spacing:-.05em}
.st1-rank small{font-size:120px;line-height:1;margin-right:8px;color:var(--red)}
.st1-rlabel{display:flex;flex-direction:column;gap:12px;padding-bottom:12px}
.st1-rlabel b{align-self:flex-start;padding:8px 16px;border-radius:10px;background:var(--red);font-size:24px;letter-spacing:.12em}
.st1-rlabel span{font-size:40px;line-height:1.1;color:rgba(255,255,255,.92)}
.st1-name{font-size:96px;line-height:.98;font-weight:700;letter-spacing:-.025em;text-wrap:balance}
.st1-meta{font-size:30px;color:rgba(255,255,255,.72)}
.st1-score{display:flex;gap:16px;margin-top:8px}
.st1-r{flex:1;height:128px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;border-radius:24px;background:rgba(255,255,255,.1);border:2px solid rgba(255,255,255,.16);backdrop-filter:blur(18px)}
.st1-r b{font-size:56px;line-height:1}
.st1-r span{font-size:20px;letter-spacing:.2em;color:rgba(255,255,255,.6)}
.st1-r.is-total{background:var(--red);border-color:var(--red);box-shadow:0 24px 48px -24px rgba(215,25,32,.9)}
.st1-r.is-total span{color:rgba(255,255,255,.85)}
.st1-prize{font-size:28px;color:rgba(255,255,255,.72)}
.st1.is-feed .st-ghost{top:160px;font-size:600px}
.st1.is-feed .st1-body{gap:16px}
.st1.is-feed .st1-rank{font-size:196px}
.st1.is-feed .st1-rank small{font-size:88px}
.st1.is-feed .st1-rlabel span{font-size:32px}
.st1.is-feed .st1-name{font-size:72px}
.st1.is-feed .st1-meta{font-size:26px}
.st1.is-feed .st1-r{height:104px;border-radius:20px}
.st1.is-feed .st1-r b{font-size:46px}
.st1.is-feed .st1-score{margin:0 0 56px}

/* ——— Seite 2: Zahlen ——— */
.st2{background:var(--cream);color:var(--ink)}
.st2 .st-ghost{-webkit-text-stroke-color:rgba(18,19,20,.06)}
.st2-photo{position:relative;flex:none;height:384px;margin-top:40px;border-radius:var(--r);overflow:hidden;box-shadow:0 40px 64px -40px rgba(18,19,20,.5)}
.st2-photo .st-chip{position:absolute;left:24px;top:24px;z-index:2}
.st2-title{margin-top:48px;font-size:80px;line-height:1;font-weight:700;letter-spacing:-.025em}
.st2-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:32px}
.st2-stat{height:160px;display:flex;flex-direction:column;justify-content:space-between;padding:24px 28px;border-radius:var(--r);background:#fff;box-shadow:0 24px 40px -32px rgba(18,19,20,.4)}
.st2-stat b{font-size:80px;line-height:.9;font-weight:700;letter-spacing:-.035em}
.st2-stat span{font-size:26px;color:var(--muted)}
.st2-stat:first-child{background:var(--red);color:#fff}
.st2-stat:first-child span{color:rgba(255,255,255,.85)}
.st2-stat:nth-child(4){background:var(--ink);color:#fff}
.st2-stat:nth-child(4) span{color:rgba(255,255,255,.7)}
.st2-chart{margin-top:16px;padding:24px 28px 56px;border-radius:var(--r);background:#fff}
.st2-chart-h{display:flex;justify-content:space-between;font-size:24px;color:var(--muted)}
.st2-rounds{position:relative;display:flex;gap:16px;height:120px;margin-top:48px}
.st2-par{position:absolute;left:0;right:0;border-top:3px dashed rgba(18,19,20,.28)}
.st2-bar{flex:1;height:100%;position:relative}
.st2-bar i{position:absolute;left:0;right:0;bottom:0;border-radius:12px 12px 4px 4px;background:var(--ink)}
.st2-bar.is-under i{background:var(--red)}
.st2-bar em{position:absolute;left:0;right:0;text-align:center;font-style:normal;font-size:30px;font-weight:700}
.st2-bar.is-under em{color:var(--red)}
.st2-bar span{position:absolute;left:0;right:0;top:calc(100% + 12px);text-align:center;font-size:20px;letter-spacing:.16em;color:#8a877f}
.st2-note{margin-top:auto;font-size:22px;letter-spacing:.04em;color:#8a877f}
.st2.is-feed .st2-photo{height:464px;margin-top:32px}
.st2.is-feed .st2-title{margin-top:32px;font-size:60px}
.st2.is-feed .st2-grid{grid-template-columns:repeat(4,1fr);gap:12px;margin-top:24px}
.st2.is-feed .st2-stat{height:152px;padding:20px 20px}
.st2.is-feed .st2-stat b{font-size:60px}
.st2.is-feed .st2-stat span{font-size:20px;line-height:1.15}
.st2.is-feed .st2-chart{margin-top:12px;padding:16px 24px 44px}
.st2.is-feed .st2-rounds{height:96px;margin-top:40px}
.st2.is-feed .st2-note{display:none}

/* ——— Seite 3: Kulissen ——— */
.st3 .st3-photo{position:absolute;left:0;right:0;top:0;height:60%}
.st3 .st-shade{position:absolute;left:0;right:0;top:0;height:60%;z-index:1;background:linear-gradient(180deg,rgba(18,19,20,.5) 0%,rgba(18,19,20,0) 26%,rgba(18,19,20,.15) 58%,#121314 100%)}
.st3-body{margin-top:auto;display:flex;flex-direction:column}
.st3-title{margin-top:24px;font-size:84px;line-height:1;font-weight:700;letter-spacing:-.025em}
.st3-points{list-style:none;padding:0;margin-top:32px;display:grid;gap:12px}
.st3-points li{display:grid;grid-template-columns:64px 1fr;gap:24px;align-items:start;padding:24px 28px;border-radius:var(--r);background:rgba(255,255,255,.07);border:2px solid rgba(255,255,255,.1)}
.st3-points em{display:grid;place-items:center;width:64px;height:64px;border-radius:50%;background:var(--red);font-style:normal;font-size:30px;font-weight:700}
.st3-points b{display:block;font-size:38px;line-height:1.15;padding-top:6px}
.st3-points span{display:block;margin-top:6px;font-size:28px;line-height:1.35;color:rgba(255,255,255,.72)}
.st3-cta{display:flex;align-items:center;justify-content:space-between;gap:24px;margin-top:24px;height:112px;padding:0 16px 0 32px;border-radius:999px;background:#fff;color:var(--ink);font-size:30px;font-weight:700}
.st3-cta i{flex:none;display:grid;place-items:center;width:80px;height:80px;border-radius:50%;background:var(--red);color:#fff;font-style:normal;font-size:36px}
.st3-next{margin-top:16px;font-size:26px;color:rgba(255,255,255,.6)}
.st3.is-feed .st3-photo,.st3.is-feed .st-shade{height:50%}
.st3.is-feed .st3-title{margin-top:16px;font-size:60px}
.st3.is-feed .st3-points{margin-top:20px;gap:10px}
.st3.is-feed .st3-points li{padding:16px 20px;grid-template-columns:48px 1fr;gap:16px;border-radius:22px}
.st3.is-feed .st3-points em{width:48px;height:48px;font-size:24px}
.st3.is-feed .st3-points b{font-size:30px;padding-top:4px}
.st3.is-feed .st3-points span{font-size:22px;margin-top:2px}
.st3.is-feed .st3-cta{margin-top:16px;height:88px;font-size:24px;padding:0 12px 0 28px}
.st3.is-feed .st3-cta i{width:64px;height:64px;font-size:28px}
.st3.is-feed .st3-next{display:none}
`;
}

function Photo({ p, label }: { p: StoryPhoto; label: string }) {
  return (
    <div className="st-photo">
      {p.src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.src} alt="" style={{ objectPosition: `${p.x}% ${p.y}%`, transform: `scale(${p.zoom})`, transformOrigin: `${p.x}% ${p.y}%` }} />
      ) : (
        <div className="st-photo-empty">{label}</div>
      )}
    </div>
  );
}

function Top({ n, format }: { n: number; format: StoryFormat }) {
  return (
    <>
      {format === "story" ? (
        <div className="st-seg" aria-hidden="true">
          {[1, 2, 3].map((i) => <i key={i} className={i <= n ? "on" : ""} />)}
        </div>
      ) : null}
      <div className="st-top">
        <div className="st-brand">
          <MgLogo className="st-logo" withName={false} />
          <span>MAURO GILARDI</span>
        </div>
        <span className="st-page">{String(n).padStart(2, "0")} / 03</span>
      </div>
    </>
  );
}

function Swipe({ format }: { format: StoryFormat }) {
  return format === "feed" ? <div className="st-swipe">WEITER <b>→</b></div> : null;
}

/** Ergebnis-Zahl: "1" → Ziffer, "T4" → rotes T + 4, sonst Text (z. B. "Cut") */
function Rank({ value }: { value: string }) {
  const m = /^(T)?\s*(\d+)$/i.exec(value.trim());
  if (!m) return <span className="st1-rank" style={{ fontSize: value.length > 4 ? 150 : 210 }}>{value}</span>;
  return (
    <span className="st1-rank">
      {m[1] ? <small>T</small> : null}
      {m[2]}
    </span>
  );
}

export function StoryPage({ data, page, format = "story" }: { data: StoryData; page: 1 | 2 | 3; format?: StoryFormat }) {
  const rounds = data.rounds.map((r) => r.trim()).filter(Boolean);
  const f = format === "feed" ? " is-feed" : "";
  if (page === 1) {
    const digit = /(\d+)/.exec(data.result)?.[1] ?? "";
    return (
      <div className={`st st1${f}`}>
        <Photo p={data.photos[0]} label="Foto 1: du im Bild" />
        <div className="st-shade" />
        {digit ? <div className="st-ghost">{digit}</div> : null}
        <div className="st-in">
          <Top n={1} format={format} />
          <div className="st1-body">
            <div className="st-kicker">TURNIER-RECAP</div>
            <div className="st1-result">
              <Rank value={data.result || "–"} />
              <span className="st1-rlabel">
                {data.tour ? <b>{data.tour.toUpperCase()}</b> : null}
                <span>{data.resultLabel}</span>
              </span>
            </div>
            <h1 className="st1-name">{data.tournament || "Turniername"}</h1>
            <p className="st1-meta">{[data.dates, data.place].filter(Boolean).join("  ·  ")}</p>
            {rounds.length ? (
              <div className="st1-score">
                {rounds.map((r, i) => (
                  <div key={i} className="st1-r"><b>{r}</b><span>R{i + 1}</span></div>
                ))}
                {data.toPar ? <div className="st1-r is-total"><b>{data.toPar}</b><span>TOTAL</span></div> : null}
              </div>
            ) : null}
            {data.prize ? <p className="st1-prize">Preisgeld {data.prize}</p> : null}
          </div>
        </div>
        <Swipe format={format} />
      </div>
    );
  }
  if (page === 2) {
    const nums = rounds.map(Number).filter((n) => Number.isFinite(n) && n > 0);
    const lo = Math.min(...nums, data.par) - 2;
    const hi = Math.max(...nums, data.par) + 1;
    const h = (n: number) => Math.max(10, ((hi - n) / (hi - lo)) * 100);
    return (
      <div className={`st st2${f}`}>
        <div className="st-in">
          <Top n={2} format={format} />
          <div className="st2-photo">
            <Photo p={data.photos[1]} label="Foto 2" />
            <span className="st-chip"><i />{data.tournament || "Turnier"}</span>
          </div>
          <h2 className="st2-title">{data.statsTitle}</h2>
          <div className="st2-grid">
            {data.stats.filter((s) => s.value || s.label).slice(0, 4).map((s, i) => (
              <div key={i} className="st2-stat"><b>{s.value}</b><span>{s.label}</span></div>
            ))}
          </div>
          {nums.length > 1 ? (
            <div className="st2-chart">
              <div className="st2-chart-h"><span>Runden</span><span>Par {data.par}</span></div>
              <div className="st2-rounds">
                <div className="st2-par" style={{ bottom: `${h(data.par)}%` }} />
                {nums.map((n, i) => (
                  <div key={i} className={`st2-bar${n < data.par ? " is-under" : ""}`}>
                    <i style={{ height: `${h(n)}%` }} />
                    <em style={{ bottom: `calc(${h(n)}% + 8px)` }}>{n}</em>
                    <span>R{i + 1}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          {data.statsNote ? <p className="st2-note">{data.statsNote}</p> : null}
        </div>
        <Swipe format={format} />
      </div>
    );
  }
  return (
    <div className={`st st3${f}`}>
      <div className="st3-photo"><Photo p={data.photos[2]} label="Foto 3: hinter den Kulissen" /></div>
      <div className="st-shade" />
      <div className="st-in">
        <Top n={3} format={format} />
        <div className="st3-body">
          <span className="st-chip is-glass"><i />{data.tournament || "Turnier"}</span>
          <h2 className="st3-title">{data.insideTitle}</h2>
          <ol className="st3-points">
            {data.points.filter((p) => p.title || p.text).slice(0, 3).map((p, i) => (
              <li key={i}><em>{i + 1}</em><div><b>{p.title}</b>{p.text ? <span>{p.text}</span> : null}</div></li>
            ))}
          </ol>
          {data.cta ? <div className="st3-cta"><span>{data.cta}</span><i>→</i></div> : null}
          {data.next ? <div className="st3-next">{data.next}</div> : null}
        </div>
      </div>
    </div>
  );
}
