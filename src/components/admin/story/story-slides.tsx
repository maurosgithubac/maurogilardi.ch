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
.st{--red:#d71920;--ink:#121314;--cream:#f3f0ea;--pad:72px;position:relative;width:1080px;height:1920px;overflow:hidden;font-family:"MG Display",Georgia,serif;color:#fff;background:var(--ink);-webkit-font-smoothing:antialiased;box-sizing:border-box;text-align:left;line-height:1.2}
.st.is-feed{height:1350px;--pad:64px}
.st *{box-sizing:border-box}
.st-in{position:absolute;inset:0;padding:var(--pad);display:flex;flex-direction:column;z-index:3}
.st-photo{position:absolute;inset:0;overflow:hidden;background:radial-gradient(120% 80% at 70% 20%,#34363a,#121314)}
.st-photo img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.st-photo-empty{position:absolute;inset:0;display:grid;place-items:center;color:rgba(255,255,255,.3);font-size:38px}
.st-seg{display:flex;gap:10px;margin:-28px 0 34px}
.st-seg i{flex:1;height:6px;border-radius:3px;background:rgba(255,255,255,.3)}
.st-seg i.on{background:#fff}
.st2 .st-seg i{background:rgba(18,19,20,.15)}.st2 .st-seg i.on{background:var(--ink)}
.st-top{display:flex;align-items:center;justify-content:space-between}
.st-brand{display:flex;align-items:center;gap:20px}
.st-logo{width:132px;color:inherit}
.st-brand span{font-size:26px;letter-spacing:.34em}
.st-page{font-size:28px;letter-spacing:.16em;opacity:.75}
.st-chip{display:inline-flex;align-items:center;gap:12px;padding:12px 24px;border-radius:999px;background:var(--red);color:#fff;font-size:28px;font-weight:700;letter-spacing:.04em;align-self:flex-start}
.st-chip i{width:11px;height:11px;border-radius:50%;background:#fff}
.st-chip.is-ghost{background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.28);backdrop-filter:blur(14px)}
.st-kicker{display:flex;align-items:center;gap:18px;font-size:28px;letter-spacing:.3em;color:rgba(255,255,255,.85)}
.st-kicker::before{content:"";width:64px;height:4px;border-radius:2px;background:var(--red)}
.st-swipe{position:absolute;right:var(--pad);bottom:calc(var(--pad) - 8px);z-index:4;display:flex;align-items:center;gap:12px;font-size:26px;letter-spacing:.2em;opacity:.8}
.st-swipe b{font-size:40px;line-height:1}
.st-ghost{position:absolute;z-index:2;font-weight:700;line-height:.8;color:transparent;-webkit-text-stroke:3px rgba(255,255,255,.22);letter-spacing:-.05em;pointer-events:none;white-space:nowrap}
/* Seite 1 */
.st1 .st-shade{position:absolute;inset:0;z-index:1;background:linear-gradient(180deg,rgba(18,19,20,.6) 0%,rgba(18,19,20,0) 20%,rgba(18,19,20,0) 38%,rgba(18,19,20,.78) 62%,#121314 96%)}
.st1 .st-ghost{right:-40px;top:420px;font-size:820px}
.st1-body{margin-top:auto;display:flex;flex-direction:column;gap:22px}
.st1-result{display:flex;align-items:flex-end;gap:26px;margin-top:10px}
.st1-rank{font-size:300px;line-height:.76;font-weight:700;letter-spacing:-.05em}
.st1-rank small{font-size:110px;vertical-align:top;margin-right:4px;color:var(--red)}
.st1-rlabel{display:grid;gap:10px;padding-bottom:20px}
.st1-rlabel b{display:inline-block;padding:8px 20px;border-radius:12px;background:var(--red);font-size:30px;letter-spacing:.08em;justify-self:start}
.st1-rlabel span{font-size:40px;color:rgba(255,255,255,.9);max-width:440px;line-height:1.1}
.st1-name{margin:6px 0 0;font-size:108px;line-height:.96;font-weight:700;letter-spacing:-.025em}
.st1-meta{margin:0;font-size:34px;color:rgba(255,255,255,.75)}
.st1-score{display:flex;gap:14px;margin-top:22px}
.st1-r{flex:1;padding:22px 0 16px;border-radius:26px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);backdrop-filter:blur(18px);text-align:center}
.st1-r b{display:block;font-size:62px;line-height:1}
.st1-r span{font-size:24px;letter-spacing:.16em;color:rgba(255,255,255,.6)}
.st1-r.is-total{background:var(--red);border-color:var(--red);box-shadow:0 20px 50px -20px rgba(215,25,32,.9)}
.st1-r.is-total span{color:rgba(255,255,255,.85)}
.st1-prize{margin:4px 0 0;font-size:32px;color:rgba(255,255,255,.75)}
.st1.is-feed .st-ghost{top:240px;font-size:640px}
.st1.is-feed .st1-rank{font-size:220px}
.st1.is-feed .st1-rank small{font-size:84px}
.st1.is-feed .st1-name{font-size:84px}
.st1.is-feed .st1-meta{font-size:30px}
.st1.is-feed .st1-r{padding:16px 0 12px}
.st1.is-feed .st1-r b{font-size:50px}
.st1.is-feed .st1-body{gap:16px;padding-bottom:40px}
/* Seite 2 */
.st2{background:var(--cream);color:var(--ink)}
.st2 .st-kicker{color:#5c5a55}
.st2-photo{position:relative;height:620px;margin-top:40px;border-radius:44px;overflow:hidden;box-shadow:0 40px 70px -40px rgba(18,19,20,.55)}
.st2-photo .st-chip{position:absolute;left:28px;top:28px;z-index:2}
.st2-title{margin:52px 0 30px;font-size:88px;line-height:1;font-weight:700;letter-spacing:-.025em}
.st2-grid{display:grid;grid-template-columns:1fr 1fr;gap:20px}
.st2-stat{position:relative;padding:30px 34px 28px;border-radius:32px;background:#fff;box-shadow:0 24px 44px -34px rgba(18,19,20,.45);overflow:hidden}
.st2-stat b{display:block;font-size:100px;line-height:.95;font-weight:700;letter-spacing:-.035em}
.st2-stat span{display:block;margin-top:12px;font-size:30px;color:#5c5a55}
.st2-stat:first-child{background:var(--red);color:#fff}
.st2-stat:first-child span{color:rgba(255,255,255,.85)}
.st2-stat:nth-child(4){background:var(--ink);color:#fff}
.st2-stat:nth-child(4) span{color:rgba(255,255,255,.7)}
.st2-chart{position:relative;margin-top:30px;padding:26px 30px 18px;border-radius:32px;background:#fff}
.st2-chart-h{display:flex;justify-content:space-between;font-size:26px;color:#5c5a55;margin-bottom:12px}
.st2-rounds{position:relative;display:flex;gap:18px;height:200px;margin:56px 0 44px}
.st2-par{position:absolute;left:0;right:0;border-top:3px dashed rgba(18,19,20,.3);z-index:1}
.st2-par span{position:absolute;right:0;top:-38px;font-size:22px;color:#8a877f}
.st2-bar{flex:1;height:100%;position:relative;z-index:2}
.st2-bar em{position:absolute;left:0;right:0;text-align:center;font-style:normal;font-size:32px;font-weight:700}
.st2-bar i{position:absolute;left:0;right:0;bottom:0;border-radius:14px 14px 6px 6px;background:var(--ink)}
.st2-bar.is-under i{background:var(--red)}
.st2-bar.is-under em{color:var(--red)}
.st2-bar span{position:absolute;left:0;right:0;top:calc(100% + 10px);text-align:center;font-size:22px;color:#8a877f;letter-spacing:.1em}
.st2-note{margin-top:auto;font-size:26px;color:#8a877f}
.st2.is-feed .st2-photo{height:400px;margin-top:28px;border-radius:36px}
.st2.is-feed .st2-title{margin:30px 0 20px;font-size:64px}
.st2.is-feed .st2-grid{grid-template-columns:repeat(4,1fr);gap:14px}
.st2.is-feed .st2-stat{padding:22px 20px 20px;border-radius:24px}
.st2.is-feed .st2-stat b{font-size:58px}
.st2.is-feed .st2-stat span{font-size:22px;margin-top:8px}
.st2.is-feed .st2-chart{margin-top:18px;padding:18px 24px 12px}
.st2.is-feed .st2-rounds{height:130px;margin:46px 0 36px}
.st2.is-feed .st2-note{display:none}
/* Seite 3 */
.st3 .st3-photo{position:absolute;left:0;right:0;top:0;height:58%}
.st3 .st-shade{position:absolute;left:0;right:0;top:0;height:58%;z-index:1;background:linear-gradient(180deg,rgba(18,19,20,.55) 0%,rgba(18,19,20,0) 28%,rgba(18,19,20,.1) 60%,#121314 100%)}
.st3 .st-ghost{left:-30px;bottom:180px;font-size:360px;-webkit-text-stroke-color:rgba(255,255,255,.07)}
.st3-body{margin-top:auto;display:flex;flex-direction:column}
.st3-title{margin:22px 0 34px;font-size:94px;line-height:1;font-weight:700;letter-spacing:-.025em}
.st3-points{list-style:none;margin:0;padding:0;display:grid;gap:18px}
.st3-points li{display:grid;grid-template-columns:76px 1fr;gap:26px;align-items:start;padding:26px 30px;border-radius:30px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12)}
.st3-points em{display:grid;place-items:center;width:76px;height:76px;border-radius:50%;background:var(--red);font-style:normal;font-size:38px;font-weight:700}
.st3-points b{display:block;font-size:44px;line-height:1.1}
.st3-points span{display:block;margin-top:8px;font-size:31px;line-height:1.35;color:rgba(255,255,255,.75)}
.st3-cta{display:flex;align-items:center;justify-content:space-between;gap:24px;margin-top:28px;padding:30px 36px;border-radius:30px;background:#fff;color:var(--ink);font-size:36px;font-weight:700;line-height:1.2}
.st3-cta i{flex:none;display:grid;place-items:center;width:72px;height:72px;border-radius:50%;background:var(--red);color:#fff;font-style:normal;font-size:40px}
.st3-next{margin-top:20px;font-size:30px;color:rgba(255,255,255,.65)}
.st3.is-feed .st3-photo,.st3.is-feed .st-shade{height:48%}
.st3.is-feed .st3-title{font-size:66px;margin:16px 0 20px}
.st3.is-feed .st3-points{gap:12px}
.st3.is-feed .st3-points li{padding:16px 22px;grid-template-columns:56px 1fr;gap:18px;border-radius:22px}
.st3.is-feed .st3-points em{width:56px;height:56px;font-size:28px}
.st3.is-feed .st3-points b{font-size:34px}
.st3.is-feed .st3-points span{font-size:24px;margin-top:4px}
.st3.is-feed .st3-cta{margin-top:18px;padding:20px 26px;font-size:28px}
.st3.is-feed .st3-cta i{width:54px;height:54px;font-size:30px}
.st3.is-feed .st3-next{display:none}
.st3.is-feed .st-ghost{display:none}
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
          <span className="st-chip is-ghost"><i />{data.tournament || "Turnier"}</span>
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
