"""Baut konzepte/index.html (Schriften eingebettet, damit die Seite auch lokal geöffnet korrekt aussieht)."""
import base64
from pathlib import Path

HERE = Path(__file__).resolve().parent
FONTS = HERE.parents[3] / "public" / "brand-assets" / "fonts"


def b64(name):
    return "data:font/ttf;base64," + base64.b64encode((FONTS / name).read_bytes()).decode()


CONCEPTS = [
    dict(n="01", name="Das Siegel", bg="#0a0a0a", fg="#fff",
         idea="Ein rundes Clubsiegel wie bei traditionsreichen Golfclubs, nur moderner: feine Doppellinie, Name im Bogen, SWITZERLAND unten, zwei rote Punkte als Bälle.",
         good="Wirkt sofort hochwertig und etabliert. Perfekt für Stickerei auf Caps und Polos, Stempel, Aufkleber, Pitchmarker und Instagram-Profil.",
         visuals=[("1-siegel-dunkel.svg", "#0a0a0a", "Auf Schwarz"), ("1-siegel-hell.svg", "#e7e3dc", "Hell"), ("1-siegel-rot.svg", "#f4f3f0", "Rot")],
         cap=True),
    dict(n="02", name="Der Pin", bg="#f4f3f0", fg="#171513",
         idea="Das letzte I von GILARDI wird zum Flaggenstock. Es überragt den Namen, oben weht die rote Fahne. Das Icon wiederholt die Idee: G plus Pin.",
         good="Die cleverste Wortmarke: Golf steckt im Namen selbst, ganz ohne zusätzliches Symbol. Stark auf Website, Banner und Fahrzeugbeschriftung.",
         visuals=[("2-pin-hell.svg", "#fff", "Wortmarke"), ("2-pin-dunkel.svg", "#0a0a0a", "Negativ"), ("2-pin-icon.svg", None, "Icon"), ("2-pin-icon-rot.svg", None, "Icon Rot")]),
    dict(n="03", name="Hole in One", bg="#d71920", fg="#fff",
         idea="Ein roter Ball rollt in die Öffnung des G und bleibt auf dem Querbalken liegen. Das G wird zum Loch, der Ball zum einzigen Farbpunkt.",
         good="Das reduzierteste Konzept und das beste Icon: funktioniert auch winzig als Favicon und wirkt wie eine Tech- oder Fashion-Marke.",
         visuals=[("3-ball-gestapelt-dunkel.svg", "#0a0a0a", "Gestapelt"), ("3-ball-horizontal.svg", "#fff", "Horizontal"), ("3-ball-icon.svg", None, "Icon"), ("3-ball-icon-rot.svg", None, "Icon Rot")]),
    dict(n="04", name="Swiss Edition", bg="#d9d5cd", fg="#171513",
         idea="Die Fahne am Stock ist eine Schweizerfahne. Dazu ein Plakat-Layout im Stil der Schweizer Grafik: riesiges, angeschnittenes G, viel Rot, klare Typografie.",
         good="Swiss made als Qualitätsversprechen, ideal für Kunden aus dem Ausland, Turniere und Events. Hinweis: Für das Schweizerkreuz in Logos und Marken gelten besondere Regeln (Wappenschutzgesetz, Swissness). Vor dem Einsatz oder einer Markeneintragung beim IGE abklären.",
         visuals=[("4-swiss-poster.svg", "#e7e3dc", "Plakat"), ("4-swiss-poster-dunkel.svg", "#e7e3dc", "Plakat Schwarz"), ("4-swiss-icon.svg", None, "Icon"), ("4-swiss-icon-dunkel.svg", None, "Icon Schwarz")],
         poster=True),
    dict(n="05", name="Die Schwungbahn", bg="#f4f3f0", fg="#171513",
         idea="Eine rote Bahn umkreist das G wie die Schwungebene eines Golfschwungs. Sie läuft hinter dem Buchstaben durch, vorne darüber und endet im Ball.",
         good="Das dynamischste Konzept: Bewegung, Technik, Coaching. Passt zu Unterricht, Schwunganalyse und Videos und lässt sich gut animieren.",
         visuals=[("5-orbit-dunkel.svg", "#0a0a0a", "Gestapelt"), ("5-orbit-hell.svg", "#f4f3f0", "Hell"), ("5-orbit-icon.svg", None, "Icon")], span=5),
    dict(n="06", name="Das Horn-G", bg="#0a0a0a", fg="#fff",
         idea="Das G besteht selbst aus Steinbock-Hörnern: Ein grosses Horn bildet den äusseren Bogen, ein kleineres liegt innen, beide mit Knoten auf der Aussenseite. Die untere Hälfte ist das echte Playfair-G mit Querbalken, darauf steht die rote Golffahne. Darunter der Schriftzug GilardiGolf in einem Wort.",
         good="Graubünden, Golf und dein Name in einem Zeichen, ganz in der Schrift deiner Marke. Funktioniert als Logo, App-Icon, Stickerei und Stempel.",
         visuals=[("6-hg-gestapelt.svg", "#f4f3f0", "Gestapelt", 4), ("6-hg-gestapelt-negativ.svg", "#0a0a0a", "Gestapelt dunkel", 4), ("6-hg-gestapelt-schwarz.svg", "#f4f3f0", "Einfarbig", 4),
                  ("6-hg-horizontal.svg", "#f4f3f0", "Horizontal", 6), ("6-hg-icon.svg", None, "Icon", 2), ("6-hg-icon-rot.svg", None, "Icon Rot", 2), ("6-hg-icon-hell.svg", None, "Icon Hell", 2)]),
]


def tile(file, bg, label, concept, span=None):
    if bg is None:  # Icon
        st = f' style="grid-column:span {span}"' if span else ""
        return f'<figure class="ic"{st}><img src="svg/{file}" alt=""><figcaption>{label}</figcaption></figure>'
    cls = "tile poster" if concept.get("poster") and "poster" in file else "tile"
    span = span or concept.get("span", 4)
    return f'<figure class="{cls}" style="background:{bg};grid-column:span {span}"><img src="svg/{file}" alt=""><figcaption>{label}</figcaption></figure>'


sections = []
for c in CONCEPTS:
    vis = "".join(tile(*v, c) if len(v) == 3 else tile(v[0], v[1], v[2], c, v[3]) for v in c["visuals"])
    sections.append(f'''
<section class="concept" style="--bg:{c["bg"]};--fg:{c["fg"]}">
  <div class="intro">
    <div class="num">{c["n"]}</div>
    <div>
      <h2>{c["name"]}</h2>
      <p class="idea">{c["idea"]}</p>
      <p class="good"><b>Stark für</b> {c["good"]}</p>
    </div>
  </div>
  <div class="visuals">{vis}</div>
</section>''')

html = f'''<!DOCTYPE html>
<html lang="de-CH">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>GilardiGolf – 6 Konzepte</title>
<style>
  @font-face {{ font-family: "Playfair"; font-weight: 400; src: url("{b64("PlayfairDisplay-Regular.ttf")}"); }}
  @font-face {{ font-family: "Playfair"; font-weight: 700; src: url("{b64("PlayfairDisplay-Bold.ttf")}"); }}
  * {{ box-sizing: border-box; }}
  body {{ margin: 0; font-family: system-ui, "Segoe UI", sans-serif; background: #0a0a0a; color: #fff; -webkit-font-smoothing: antialiased; }}
  .cover {{ min-height: 92vh; display: flex; flex-direction: column; justify-content: space-between; padding: clamp(28px,5vw,72px); background: #0a0a0a; position: relative; overflow: hidden; }}
  .cover small {{ letter-spacing: .3em; text-transform: uppercase; font-size: .7rem; color: rgb(255 255 255 / 50%); }}
  .cover h1 {{ font-family: "Playfair"; font-weight: 700; font-size: clamp(4rem, 15vw, 15rem); line-height: .82; margin: 0; letter-spacing: -.03em; }}
  .cover h1 em {{ font-style: normal; color: #d71920; }}
  .cover p {{ max-width: 46ch; color: rgb(255 255 255 / 65%); line-height: 1.6; margin: 28px 0 0; }}
  .cover .row {{ display: flex; gap: 10px; flex-wrap: wrap; margin-top: 40px; }}
  .cover .row a {{ color: #fff; text-decoration: none; border: 1px solid rgb(255 255 255 / 22%); padding: 10px 16px; border-radius: 999px; font-size: .85rem; }}
  .cover .row a:hover {{ background: #d71920; border-color: #d71920; }}
  .concept {{ background: var(--bg); color: var(--fg); padding: clamp(56px,8vw,120px) clamp(20px,5vw,72px); }}
  .intro {{ display: grid; grid-template-columns: minmax(120px, 280px) 1fr; gap: 32px; max-width: 1400px; margin: 0 auto 56px; }}
  .num {{ font-family: "Playfair"; font-weight: 700; font-size: clamp(5rem, 12vw, 11rem); line-height: .8; color: #d71920; letter-spacing: -.04em; }}
  .concept[style*="#d71920"] .num {{ color: #0a0a0a; }}
  h2 {{ font-family: "Playfair"; font-weight: 700; font-size: clamp(2.4rem, 5vw, 4.4rem); margin: 0 0 18px; letter-spacing: -.02em; line-height: 1; }}
  .idea {{ font-size: 1.15rem; line-height: 1.6; max-width: 60ch; margin: 0 0 14px; }}
  .good {{ line-height: 1.6; max-width: 62ch; margin: 0; opacity: .7; }}
  .good b {{ text-transform: uppercase; letter-spacing: .18em; font-size: .7rem; margin-right: 6px; opacity: 1; }}
  .visuals {{ display: grid; grid-template-columns: repeat(12, 1fr); gap: 14px; max-width: 1400px; margin: 0 auto; align-items: stretch; }}
  figure {{ margin: 0; position: relative; }}
  figcaption {{ font-size: .65rem; letter-spacing: .22em; text-transform: uppercase; opacity: .55; }}
  .tile {{ border-radius: 4px; padding: clamp(24px,3vw,48px); display: flex; align-items: center; justify-content: center; min-height: 340px; box-shadow: 0 30px 60px -30px rgb(0 0 0 / 45%); }}
  .tile img {{ max-width: 100%; max-height: 280px; }}
  .tile figcaption {{ position: absolute; left: 16px; top: 14px; color: #888; }}
  .tile.poster {{ padding: 0; min-height: 0; background: none !important; }}
  .tile.poster img {{ max-height: none; width: 100%; display: block; border-radius: 4px; }}
  .ic {{ grid-column: span 2; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; }}
  .ic img {{ width: 100%; max-width: 260px; border-radius: 22%; box-shadow: 0 30px 60px -24px rgb(0 0 0 / 50%); }}
  footer {{ padding: 40px clamp(20px,5vw,72px) 70px; color: rgb(255 255 255 / 55%); font-size: .85rem; line-height: 1.6; }}
  @media (max-width: 860px) {{
    .intro {{ grid-template-columns: 1fr; gap: 8px; }}
    .visuals > * {{ grid-column: span 12 !important; }}
    .ic {{ grid-column: span 6 !important; }}
    .tile {{ grid-column: span 12 !important; }}
  }}
</style>
</head>
<body>
<header class="cover">
  <small>GilardiGolf · 6 Konzepte · Dezember 2026</small>
  <div>
    <h1>Sechs Wege<br>zum <em>Grün.</em></h1>
    <p>Gleiche DNA wie dein MG-Logo: Playfair, Schwarz, Weiss und Signature-Rot. Jeder Vorschlag erzählt die Marke anders, dazu kommt der Bündner Bock als Maskottchen. Sie lassen sich auch kombinieren, zum Beispiel ein Hauptlogo mit dem Siegel als Zweitzeichen.</p>
    <div class="row">{"".join(f'<a href="#k{c["n"]}">{c["n"]} · {c["name"]}</a>' for c in CONCEPTS)}</div>
  </div>
</header>
{"".join(s.replace('<section class="concept"', f'<section id="k{c["n"]}" class="concept"', 1) for s, c in zip(sections, CONCEPTS))}
<footer>Alle Entwürfe als SVG in <code>docs/brand/gilardigolf/konzepte/svg</code>. Neu erzeugen mit <code>python docs/brand/gilardigolf/konzepte/concepts.py</code> und <code>python docs/brand/gilardigolf/konzepte/build_page.py</code>.</footer>
</body>
</html>
'''
(HERE / "index.html").write_text(html, encoding="utf-8")
print("Seite geschrieben:", HERE / "index.html")
