"""Fünf Logo-Konzepte für GilardiGolf (Playfair, Schwarz/Weiss/Signature-Rot).

Aufruf aus dem Projektordner:  python docs/brand/gilardigolf/konzepte/concepts.py
"""
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from fontTools.pens.svgPathPen import SVGPathPen  # noqa: E402
from fontTools.pens.transformPen import TransformPen  # noqa: E402

from generate import BOLD, REG, G_TOP, INK, BLACK, RED, PAPER, WHITE  # noqa: E402

OUT = HERE / "svg"


def write(name, content):
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / name).write_text(content, encoding="utf-8")


def svg(w, h, body, bg=None, rx=0):
    rect = f'<rect width="{w:.0f}" height="{h:.0f}" rx="{rx}" fill="{bg}"/>' if bg else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" '
        f'width="{w:.0f}" height="{h:.0f}">{rect}{body}</svg>\n'
    )


def g_path():
    """Das G in Schrifteinheiten, y nach unten, Oberkante 0, Box x 43..712, y 0..736."""
    pen = SVGPathPen(BOLD.gs)
    BOLD.glyph("G").draw(TransformPen(pen, (1, 0, 0, -1, 0, G_TOP)))
    return pen.getCommands()


G = g_path()
CROSSBAR = 426  # Oberkante des Querbalkens


def place(content, box, x, y, height):
    """Inhalt (in Mark-Einheiten mit Box x0,y0,x1,y1) bei x,y mit gegebener Höhe platzieren."""
    x0, y0, x1, y1 = box
    s = height / (y1 - y0)
    return f'<g transform="translate({x - x0 * s:.2f} {y - y0 * s:.2f}) scale({s:.5f})">{content}</g>', (x1 - x0) * s


def text_on_circle(font, s, cx, cy, r, size, tracking, top=True):
    """Text entlang eines Kreises. top=True: oben, im Uhrzeigersinn; sonst unten, lesbar von links."""
    scale = size / font.upm
    advances = []
    for i, ch in enumerate(s):
        a = (font.glyph(" ").width * 0.6 if ch == " " else font.glyph(ch).width) * scale
        advances.append(a)
    total = sum(advances) + tracking * size * (len(s) - 1)
    pen = SVGPathPen(font.gs)
    pos = 0.0
    for ch, a in zip(s, advances):
        c = pos + a / 2
        if ch != " ":
            if top:
                th = -math.pi / 2 - total / 2 / r + c / r
                rot = th + math.pi / 2
            else:
                th = math.pi / 2 + total / 2 / r - c / r
                rot = th - math.pi / 2
            px, py = cx + r * math.cos(th), cy + r * math.sin(th)
            co, si = math.cos(rot), math.sin(rot)
            # Glyph: lokales x = s*gx - a/2, lokales y = -s*gy, dann drehen, dann verschieben
            m = (scale * co, scale * si, scale * si, -scale * co,
                 px - co * a / 2, py - si * a / 2)
            font.glyph(ch).draw(TransformPen(pen, m))
        pos += a + tracking * size
    return pen.getCommands()


# --- Bildmarken (alle in G-Einheiten) -------------------------------------------------
def mark_flag(g, flag, stick=None, cross=None):
    stick = stick or g
    body = (
        f'<path d="{G}" fill="{g}"/>'
        f'<rect x="456" y="168" width="22" height="{CROSSBAR - 168}" fill="{stick}"/>'
        f'<rect x="478" y="168" width="108" height="80" fill="{flag}"/>'
    )
    return body, (43, 0, 712, 736)


def mark_ball(g, ball):
    r = 66
    body = f'<path d="{G}" fill="{g}"/><circle cx="522" cy="{CROSSBAR - r - 2}" r="{r}" fill="{ball}"/>'
    return body, (43, 0, 712, 736)


def mark_swiss(g, flag, cross):
    fs = 112
    x, y = 478, 150
    w = fs * 6 / 32 * 1.15
    ln = fs * 20 / 32
    cx, cy = x + fs / 2, y + fs / 2
    body = (
        f'<path d="{G}" fill="{g}"/>'
        f'<rect x="456" y="{y}" width="22" height="{CROSSBAR - y}" fill="{g}"/>'
        f'<rect x="{x}" y="{y}" width="{fs}" height="{fs}" fill="{flag}"/>'
        f'<rect x="{cx - w / 2:.1f}" y="{cy - ln / 2:.1f}" width="{w:.1f}" height="{ln:.1f}" fill="{cross}"/>'
        f'<rect x="{cx - ln / 2:.1f}" y="{cy - w / 2:.1f}" width="{ln:.1f}" height="{w:.1f}" fill="{cross}"/>'
    )
    return body, (43, 0, 712, 736)


def mark_orbit(g, ring, bg):
    """G mit Schwungbahn: Ellipse läuft hinter dem G durch und vorne darüber, mit Ball."""
    cx, cy, rx, ry, rot = 380, 400, 560, 150, -18
    sw = 16
    ell = f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" transform="rotate({rot} {cx} {cy})" fill="none"'
    # vordere (untere) Hälfte der Ellipse über das G legen
    clip = (
        f'<clipPath id="front-{bg[1:]}"><rect x="{cx - rx - 40}" y="{cy}" width="{2 * rx + 80}" height="{ry + 60}" '
        f'transform="rotate({rot} {cx} {cy})"/></clipPath>'
    )
    bx0, by0 = rx * math.cos(math.radians(34)), ry * math.sin(math.radians(34))
    rr = math.radians(rot)
    bx = cx + bx0 * math.cos(rr) - by0 * math.sin(rr)
    by = cy + bx0 * math.sin(rr) + by0 * math.cos(rr)
    body = (
        f"<defs>{clip}</defs>"
        f'{ell} stroke="{ring}" stroke-width="{sw}"/>'
        f'<path d="{G}" fill="{g}"/>'
        f'<g clip-path="url(#front-{bg[1:]})">{ell} stroke="{bg}" stroke-width="{sw + 26}"/>{ell} stroke="{ring}" stroke-width="{sw}"/></g>'
        f'<circle cx="{bx:.1f}" cy="{by:.1f}" r="46" fill="{bg}"/><circle cx="{bx:.1f}" cy="{by:.1f}" r="34" fill="{ring}"/>'
    )
    return body, (cx - rx - 20, -10, cx + rx + 20, 760)


# --- Lockups ----------------------------------------------------------------------------
def stacked(mark, ink, accent, bg=None, tagline=None, W=1200, mh=400):
    content, box = mark
    s = mh / (box[3] - box[1])
    mw = (box[2] - box[0]) * s
    top = 80
    g, _ = place(content, box, (W - mw) / 2, top, mh)
    big = 150
    _, w1 = BOLD.text("GILARDI", 0, 0, big, -0.005)
    base1 = top + mh + 90 + BOLD.cap * big
    d1, _ = BOLD.text("GILARDI", (W - w1) / 2, base1, big, -0.005)
    small = 78
    tr = (w1 - REG.width("GOLF", small)) / 3 / small
    _, w2 = REG.text("GOLF", 0, 0, small, tr)
    base2 = base1 + 50 + REG.cap * small
    d2, _ = REG.text("GOLF", (W - w2) / 2, base2, small, tr)
    H = base2 + 80
    body = g + f'<path d="{d1}" fill="{ink}"/><path d="{d2}" fill="{accent}"/>'
    if tagline:
        ts = 26
        _, tw = REG.text(tagline, 0, 0, ts, 0.5)
        d3, _ = REG.text(tagline, (W - tw) / 2, base2 + 70, ts, 0.5)
        body += f'<path d="{d3}" fill="{ink}" opacity=".6"/>'
        H += 50
    return svg(W, H, body, bg=bg)


def horizontal(mark, ink, accent, bg=None, mh=300):
    content, box = mark
    pad = 50
    g, mw = place(content, box, pad, pad, mh)
    tx = pad + mw + 64
    big = 176
    small = 76
    cap1, cap2, between = BOLD.cap * big, REG.cap * small, 44
    base1 = pad + mh * 0.12 + cap1
    base2 = base1 + between + cap2
    d1, w1 = BOLD.text("GILARDI", tx, base1, big, -0.005)
    tr = (w1 - REG.width("GOLF", small)) / 3 / small
    d2, _ = REG.text("GOLF", tx + 3, base2, small, tr)
    W = tx + w1 + pad
    H = pad * 2 + mh
    return svg(W, H, g + f'<path d="{d1}" fill="{ink}"/><path d="{d2}" fill="{accent}"/>', bg=bg)


def icon(mark, bg, size=1024, fill=0.62, rx=0, dx=0.012):
    content, box = mark
    h = size * fill
    s = h / (box[3] - box[1])
    w = (box[2] - box[0]) * s
    g, _ = place(content, box, (size - w) / 2 + size * dx, (size - h) / 2, h)
    return svg(size, size, g, bg=bg, rx=rx)


# --- 1 · Siegel ---------------------------------------------------------------------------
def seal(ink, accent, bg, fill_bg=True):
    S, c = 1000, 500
    body = ""
    if fill_bg:
        body += f'<circle cx="{c}" cy="{c}" r="498" fill="{bg}"/>'
    body += f'<circle cx="{c}" cy="{c}" r="470" fill="none" stroke="{ink}" stroke-width="8"/>'
    body += f'<circle cx="{c}" cy="{c}" r="340" fill="none" stroke="{ink}" stroke-width="2.5"/>'
    content, box = mark_flag(ink, accent)
    g, mw = place(content, box, 0, 0, 380)
    g, _ = place(content, box, c - mw / 2 + 8, c - 196, 380)
    body += g
    body += f'<path d="{text_on_circle(BOLD, "GILARDI GOLF", c, c, 382, 70, 0.16, top=True)}" fill="{ink}"/>'
    body += f'<path d="{text_on_circle(REG, "SWITZERLAND", c, c, 430, 46, 0.42, top=False)}" fill="{ink}"/>'
    for ang in (math.radians(200), math.radians(-20)):
        body += f'<circle cx="{c + 405 * math.cos(ang):.1f}" cy="{c + 405 * math.sin(ang):.1f}" r="11" fill="{accent}"/>'
    return svg(S, S, body)


# --- 2 · Der Pin: das letzte I von GILARDI ist der Flaggenstock ---------------------------
def pin_wordmark(ink, accent, sub, bg=None):
    pad = 60
    size = 220
    cap = BOLD.cap * size
    rise = cap * 0.62
    base = pad + rise + cap
    d1, w1 = BOLD.text("GILARD", pad, base, size, -0.005)
    sx = pad + w1 + size * 0.06
    sw = 17
    top = base - cap - rise
    fw, fh = 100, 70
    small = 74
    tr = (w1 - REG.width("GOLF", small)) / 3 / small
    base2 = base + 52 + REG.cap * small
    d2, _ = REG.text("GOLF", pad + 3, base2, small, tr)
    W = sx + sw + fw + pad
    H = base2 + pad
    body = (
        f'<path d="{d1}" fill="{ink}"/>'
        f'<rect x="{sx:.1f}" y="{top:.1f}" width="{sw}" height="{base - top:.1f}" fill="{ink}"/>'
        f'<rect x="{sx + sw:.1f}" y="{top:.1f}" width="{fw}" height="{fh}" fill="{accent}"/>'
        f'<rect x="{sx - 26:.1f}" y="{base - 3:.1f}" width="{sw + 52}" height="6" fill="{ink}"/>'
        f'<path d="{d2}" fill="{sub}"/>'
    )
    return svg(W, H, body, bg=bg)


def pin_icon(bg, ink, accent, size=1024, rx=0):
    gsize = 620
    cap = BOLD.cap * gsize
    rise = cap * 0.5
    gw = BOLD.glyph("G").width * gsize / BOLD.upm
    sw, fw, fh = 30, 150, 104
    total = gw + 40 + sw + fw
    x = (size - total) / 2
    base = (size + cap + rise) / 2
    d, _ = BOLD.text("G", x, base, gsize)
    sx = x + gw + 30
    top = base - cap - rise
    body = (
        f'<path d="{d}" fill="{ink}"/>'
        f'<rect x="{sx:.1f}" y="{top:.1f}" width="{sw}" height="{base - top:.1f}" fill="{ink}"/>'
        f'<rect x="{sx + sw:.1f}" y="{top:.1f}" width="{fw}" height="{fh}" fill="{accent}"/>'
    )
    return svg(size, size, body, bg=bg, rx=rx)


# --- 4 · Swiss Poster: riesiges G angeschnitten -----------------------------------------
def poster(bg, g, flag, cross):
    W, H = 1200, 1500
    content, box = mark_swiss(g, flag, cross)
    gm, _ = place(content, box, 150, 380, 1320)
    big = 120
    d1, w1 = BOLD.text("GILARDI", 80, 190, big, -0.005)
    small = 58
    tr = (w1 - REG.width("GOLF", small)) / 3 / small
    d2, _ = REG.text("GOLF", 83, 190 + 40 + REG.cap * small, small, tr)
    ts = 24
    _, t3 = REG.text("SWITZERLAND", 0, 0, ts, 0.5)
    d3, _ = REG.text("SWITZERLAND", W - 80 - t3, 190 - BOLD.cap * big + REG.cap * ts, ts, 0.5)
    _, tw = REG.text("EST. 2026", 0, 0, ts, 0.5)
    d4, _ = REG.text("EST. 2026", W - 80 - tw, 190 - BOLD.cap * big + REG.cap * ts + 44, ts, 0.5)
    body = (
        f'<clipPath id="pc"><rect width="{W}" height="{H}"/></clipPath><g clip-path="url(#pc)">{gm}</g>'
        f'<path d="{d1}" fill="{g}"/><path d="{d2}" fill="{g}"/>'
        f'<path d="{d3}" fill="{g}"/><path d="{d4}" fill="{g}"/>'
    )
    return svg(W, H, body, bg=bg)


if __name__ == "__main__":
    # 1 Siegel
    write("1-siegel-hell.svg", seal(INK, RED, PAPER))
    write("1-siegel-dunkel.svg", seal(WHITE, RED, BLACK))
    write("1-siegel-rot.svg", seal(WHITE, BLACK, RED))
    # 2 Pin
    write("2-pin-hell.svg", pin_wordmark(INK, RED, RED))
    write("2-pin-dunkel.svg", pin_wordmark(WHITE, RED, RED))
    write("2-pin-icon.svg", pin_icon(BLACK, WHITE, RED))
    write("2-pin-icon-rot.svg", pin_icon(RED, WHITE, BLACK))
    # 3 Hole in One
    write("3-ball-gestapelt-hell.svg", stacked(mark_ball(INK, RED), INK, RED))
    write("3-ball-gestapelt-dunkel.svg", stacked(mark_ball(WHITE, RED), WHITE, RED))
    write("3-ball-horizontal.svg", horizontal(mark_ball(INK, RED), INK, RED))
    write("3-ball-icon.svg", icon(mark_ball(WHITE, RED), BLACK))
    write("3-ball-icon-rot.svg", icon(mark_ball(WHITE, BLACK), RED))
    # 4 Swiss
    write("4-swiss-poster.svg", poster(RED, WHITE, WHITE, RED))
    write("4-swiss-poster-dunkel.svg", poster(BLACK, WHITE, RED, WHITE))
    write("4-swiss-horizontal.svg", horizontal(mark_swiss(INK, RED, WHITE), INK, RED))
    write("4-swiss-icon.svg", icon(mark_swiss(WHITE, WHITE, RED), RED))
    write("4-swiss-icon-dunkel.svg", icon(mark_swiss(WHITE, RED, WHITE), BLACK))
    # 5 Orbit
    write("5-orbit-dunkel.svg", stacked(mark_orbit(WHITE, RED, BLACK), WHITE, RED, bg=BLACK, W=1400))
    write("5-orbit-hell.svg", stacked(mark_orbit(INK, RED, PAPER), INK, RED, bg=PAPER, W=1400))
    write("5-orbit-icon.svg", icon(mark_orbit(WHITE, RED, BLACK), BLACK, fill=0.5, dx=0))
    print("Konzepte geschrieben nach", OUT)
