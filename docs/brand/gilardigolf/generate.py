"""Erzeugt Logo und Icon der Marke GilardiGolf als SVG (Schrift in Pfade umgewandelt).

Aufruf aus dem Projektordner:  python docs/brand/gilardigolf/generate.py
PNG-Exporte danach mit:        node docs/brand/gilardigolf/export-png.mjs
"""
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent / "svg"
FONTS = ROOT / "public" / "brand-assets" / "fonts"

INK = "#171513"
BLACK = "#0a0a0a"
RED = "#d71920"
PAPER = "#f4f3f0"
WHITE = "#ffffff"


class Font:
    def __init__(self, file, folder=FONTS):
        self.tt = TTFont(folder / file)
        self.cap = self.tt["OS/2"].sCapHeight / self.tt["head"].unitsPerEm
        self.gs = self.tt.getGlyphSet()
        self.cmap = self.tt.getBestCmap()
        self.upm = self.tt["head"].unitsPerEm

    def glyph(self, ch):
        return self.gs[self.cmap[ord(ch)]]

    def text(self, s, x, baseline, size, tracking=0.0):
        """Pfad für Text; size = Schriftgrösse in px, tracking in em. Gibt (d, breite) zurück."""
        scale = size / self.upm
        pen = SVGPathPen(self.gs)
        cursor = x
        n = len(s)
        for i, ch in enumerate(s):
            if ch == " ":
                cursor += self.glyph(" ").width * scale * 0.6 + tracking * size
                continue
            g = self.glyph(ch)
            g.draw(TransformPen(pen, (scale, 0, 0, -scale, cursor, baseline)))
            cursor += g.width * scale
            if i < n - 1:
                cursor += tracking * size
        return pen.getCommands(), cursor - x

    def width(self, s, size, tracking=0.0):
        return self.text(s, 0, 0, size, tracking)[1]


BOLD = Font("PlayfairDisplay-Bold.ttf")
REG = Font("PlayfairDisplay-Regular.ttf")
SUB_SCALE = 1.4  # Playfair Regular ist fein: GOLF etwas grösser setzen
SUB = REG  # Schrift für GOLF

# --- Bildmarke: Serifen-G, aus dessen Querbalken ein Flaggenstock wächst ------------
# Koordinaten in Schrifteinheiten, y nach unten, Oberkante des G = 0.
G_TOP = 722  # yMax des Glyphen
G_BOX = (43, 0, 712, 736)  # x0, y0, x1, y1 nach dem Spiegeln


def mark_paths(g_fill, flag_fill, stick_fill=None, bold_pin=False):
    stick_fill = stick_fill or g_fill
    pen = SVGPathPen(BOLD.gs)
    BOLD.glyph("G").draw(TransformPen(pen, (1, 0, 0, -1, 0, G_TOP)))
    if bold_pin:  # für sehr kleine Grössen (Favicon)
        sx, sw, top, fw, fh = 444, 46, 150, 112, 100
    else:
        sx, sw, top, fw, fh = 456, 22, 168, 108, 80
    return (
        f'<path d="{pen.getCommands()}" fill="{g_fill}"/>'
        f'<rect x="{sx}" y="{top}" width="{sw}" height="{426 - top}" fill="{stick_fill}"/>'
        f'<rect x="{sx + sw}" y="{top}" width="{fw}" height="{fh}" fill="{flag_fill}"/>'
    )


def mark_group(x, y, height, **kw):
    """Bildmarke so platzieren, dass ihre Box bei (x, y) beginnt und height hoch ist."""
    s = height / (G_BOX[3] - G_BOX[1])
    return f'<g transform="translate({x - G_BOX[0] * s:.2f} {y:.2f}) scale({s:.5f})">{mark_paths(**kw)}</g>'


def mark_width(height):
    return (G_BOX[2] - G_BOX[0]) * height / (G_BOX[3] - G_BOX[1])


def svg(w, h, body, bg=None, rx=0):
    rect = f'<rect width="{w}" height="{h}" rx="{rx}" fill="{bg}"/>' if bg else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" '
        f'width="{w:.0f}" height="{h:.0f}">{rect}{body}</svg>\n'
    )


def write(name, content):
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / name).write_text(content, encoding="utf-8")


# --- Icon (quadratisch) ---------------------------------------------------------------
def icon(bg, g, flag, rx=0, bold_pin=False, size=1024, fill_ratio=0.64):
    h = size * fill_ratio
    w = mark_width(h)
    # optische Mitte: G leicht nach rechts, da die offene Seite rechts liegt
    x = (size - w) / 2 + size * 0.012
    y = (size - h) / 2
    return svg(size, size, mark_group(x, y, h, g_fill=g, flag_fill=flag, bold_pin=bold_pin), bg=bg, rx=rx)


# --- Logo horizontal: Bildmarke + GILARDI (Serif, eng) / GOLF (Grotesk, gesperrt, rot) --
def lockup_horizontal(ink, accent, bg=None):
    pad = 40
    mh = 280
    mw = mark_width(mh)
    tx = pad + mw + 60
    big = 176
    small = 54 * SUB_SCALE
    cap1, cap2, between = BOLD.cap * big, SUB.cap * small, 44
    base1 = pad + 4 + cap1  # Oberkante bündig mit dem G
    base2 = base1 + between + cap2
    d1, w1 = BOLD.text("GILARDI", tx, base1, big, -0.005)
    tr = (w1 - SUB.width("GOLF", small)) / 3 / small  # GOLF auf Breite von GILARDI gesperrt
    d2, w2 = SUB.text("GOLF", tx + 3, base2, small, tr)
    W = tx + w1 + pad
    H = pad * 2 + max(mh, base2 - pad + 6)
    body = (
        mark_group(pad, pad, mh, g_fill=ink, flag_fill=accent)
        + f'<path d="{d1}" fill="{ink}"/>'
        + f'<path d="{d2}" fill="{accent}"/>'
    )
    return svg(W, H, body, bg=bg)


# --- Hauptlogo gestapelt ------------------------------------------------------------
def lockup_stacked(ink, accent, bg=None):
    W = 1200
    mh = 400
    mw = mark_width(mh)
    top = 70
    big = 150
    d1, w1 = BOLD.text("GILARDI", 0, 0, big, -0.005)
    base1 = top + mh + 80 + BOLD.cap * big
    d1, _ = BOLD.text("GILARDI", (W - w1) / 2, base1, big, -0.005)
    small = 56 * SUB_SCALE
    tr = (w1 - SUB.width("GOLF", small)) / 3 / small
    d2, w2 = SUB.text("GOLF", 0, 0, small, tr)
    base2 = base1 + 50 + SUB.cap * small
    d2, _ = SUB.text("GOLF", (W - w2) / 2, base2, small, tr)
    H = base2 + 70
    body = (
        mark_group((W - mw) / 2 + 6, top, mh, g_fill=ink, flag_fill=accent)
        + f'<path d="{d1}" fill="{ink}"/>'
        + f'<path d="{d2}" fill="{accent}"/>'
    )
    return svg(W, H, body, bg=bg)


# --- Wortmarke einzeilig: GILARDI (Serif) + GOLF (Grotesk, gleiche Versalhöhe) --------
def wordmark(ink, accent, bg=None):
    pad = 40
    size = 150
    cap = BOLD.cap * size
    d1, w1 = BOLD.text("GILARDI", pad, pad + cap, size, -0.005)
    ssize = cap / SUB.cap
    gap = 0.22 * size
    d2, w2 = SUB.text("GOLF", pad + w1 + gap, pad + cap, ssize, 0.04)
    W = pad * 2 + w1 + gap + w2
    H = pad * 2 + cap + 3
    return svg(W, H, f'<path d="{d1}" fill="{ink}"/><path d="{d2}" fill="{accent}"/>', bg=bg)


if __name__ == "__main__":
    # Icons
    write("icon-schwarz.svg", icon(BLACK, WHITE, RED))
    write("icon-hell.svg", icon(PAPER, INK, RED))
    write("icon-rot.svg", icon(RED, WHITE, BLACK))
    write("icon-app-schwarz.svg", icon(BLACK, WHITE, RED, rx=224))
    write("icon-favicon.svg", icon(BLACK, WHITE, RED, rx=180, bold_pin=True, fill_ratio=0.72))
    write("bildmarke.svg", svg(mark_width(736), 736, mark_group(0, 0, 736, g_fill=INK, flag_fill=RED)))
    write("bildmarke-negativ.svg", svg(mark_width(736), 736, mark_group(0, 0, 736, g_fill=WHITE, flag_fill=RED)))
    # Logos
    write("logo-horizontal.svg", lockup_horizontal(INK, RED))
    write("logo-horizontal-negativ.svg", lockup_horizontal(WHITE, RED))
    write("logo-horizontal-rot.svg", lockup_horizontal(WHITE, BLACK))
    write("logo-gestapelt.svg", lockup_stacked(INK, RED))
    write("logo-gestapelt-negativ.svg", lockup_stacked(WHITE, RED))
    write("wortmarke.svg", wordmark(INK, RED))
    write("wortmarke-negativ.svg", wordmark(WHITE, RED))
    print("SVGs geschrieben nach", OUT)
