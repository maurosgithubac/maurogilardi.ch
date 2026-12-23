"""Das Horn-G: obere Hälfte des G aus zwei Steinbock-Hörnern, untere Hälfte echtes Playfair-G, Fahne auf dem Querbalken.

Aufruf aus dem Projektordner:  python docs/brand/gilardigolf/konzepte/horn_g.py
"""
import math
from pathlib import Path

import concepts as C

OUT = Path(__file__).resolve().parent / "svg"
INK, BLACK, RED, PAPER, WHITE = C.INK, C.BLACK, C.RED, C.PAPER, C.WHITE


def bez(p, t):
    u = 1 - t
    return tuple(u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * d for a, b, c, d in zip(*p))


def bez_d(p, t):
    u = 1 - t
    return tuple(3 * u * u * (b - a) + 6 * u * t * (c - b) + 3 * t * t * (d - c) for a, b, c, d in zip(*p))


def horn(curve, w0, w1, knots, k0, k1, amp=0.5, side=1, n=400, power=1.0):
    """Horn mit Knoten auf der Aussenseite, nur zwischen t=k0 und t=k1."""
    outer, inner = [], []
    for i in range(n + 1):
        t = i / n
        x, y = bez(curve, t)
        dx, dy = bez_d(curve, t)
        ln = math.hypot(dx, dy)
        nx, ny = -dy / ln * side, dx / ln * side
        w = (w0 * (1 - t) ** power + w1 * t) / 2
        bump = 0.0
        if k0 <= t <= k1:
            u = (t - k0) / (k1 - k0)
            ph = (u * knots) % 1.0
            env = math.sin(math.pi * u) ** 0.5
            # asymmetrisch: langsam ansteigend, kurz abfallend, wie echte Hornwülste
            bump = math.sin(math.pi * ph ** 0.72) ** 1.3 * env
        wo = w * (1 + amp * bump)
        outer.append((x + nx * wo, y + ny * wo))
        inner.append((x - nx * w, y - ny * w))
    pts = outer + inner[::-1]
    return "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in pts) + "Z"


# G-Einheiten: Oberkante 0, Box x 43..712, y 0..736, Querbalken-Oberkante 426
OUTER = ((141.5, 560), (123.5, 170), (360, -60), (706, 128))   # grosses Horn: aus dem Bauch des G bis oben rechts
INNER = ((176, 520), (196, 270), (360, 130), (566, 236))  # kleines Horn innen


def mark(g, flag, gap, uid):
    outer = horn(OUTER, 186, 8, 10, 0.28, 0.86, amp=0.34, side=-1, power=1.2)
    inner = horn(INNER, 84, 6, 7, 0.26, 0.86, amp=0.36, side=-1, power=1.1)
    clip = f'<clipPath id="low{uid}"><rect x="-100" y="490" width="1000" height="500"/><rect x="300" y="392" width="700" height="600"/></clipPath>'
    flag_svg = (f'<rect x="604" y="262" width="12" height="166" fill="{g}"/>'
                f'<path d="M616 262 L702 290 L616 318 Z" fill="{flag}"/>')
    body = (
        clip
        + f'<g clip-path="url(#low{uid})"><path d="{C.G}" fill="{g}"/></g>'
        + f'<clipPath id="hz{uid}"><rect x="-200" y="-600" width="1200" height="1092"/><path d="{C.G}"/></clipPath>'
        + f'<g clip-path="url(#hz{uid})"><path d="{outer}" fill="{g}"/></g>'
        + f'<clipPath id="up{uid}"><rect x="-100" y="-300" width="1000" height="600"/></clipPath>'
        + f'<g clip-path="url(#up{uid})"><path d="{inner}" fill="none" stroke="{gap}" stroke-width="14" stroke-linejoin="round"/></g>'
        + f'<path d="{inner}" fill="{g}"/>'
        + flag_svg
    )
    return body, (20, -80, 740, 750)


# --- Schriftzug GilardiGolf (ein Wort, Playfair Bold) --------------------------------------
def word(ink, accent, x, baseline, size):
    d1, w1 = C.BOLD.text("Gilardi", x, baseline, size, -0.01)
    d2, w2 = C.BOLD.text("Golf", x + w1 + size * 0.01, baseline, size, -0.01)
    return f'<path d="{d1}" fill="{ink}"/><path d="{d2}" fill="{accent}"/>', w1 + w2 + size * 0.01


def stacked(m, ink, accent, bg=None, W=1400, mh=620):
    content, box = m
    s = mh / (box[3] - box[1])
    mw = (box[2] - box[0]) * s
    top = 90
    g, _ = C.place(content, box, (W - mw) / 2, top, mh)
    size = 190
    _, tw = word(ink, accent, 0, 0, size)
    base = top + mh + 70 + C.BOLD.cap * size
    w, _ = word(ink, accent, (W - tw) / 2, base, size)
    H = base + 0.25 * size + 80
    return C.svg(W, H, g + w, bg=bg)


def horizontal(m, ink, accent, bg=None, mh=420):
    content, box = m
    pad = 60
    g, mw = C.place(content, box, pad, pad, mh)
    size = 200
    tx = pad + mw + 50
    base = pad + mh * 0.58 + C.BOLD.cap * size / 2
    w, tw = word(ink, accent, tx, base, size)
    return C.svg(tx + tw + pad, mh + pad * 2, g + w, bg=bg)


def write(name, content):
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / name).write_text(content, encoding="utf-8")


if __name__ == "__main__":
    for old in OUT.glob("6-*.svg"):
        old.unlink()
    write("6-hg-gestapelt.svg", stacked(mark(INK, RED, PAPER, "a"), INK, RED, bg=PAPER))
    write("6-hg-gestapelt-schwarz.svg", stacked(mark(INK, INK, PAPER, "b"), INK, INK, bg=PAPER))
    write("6-hg-gestapelt-negativ.svg", stacked(mark(WHITE, RED, BLACK, "c"), WHITE, RED, bg=BLACK))
    write("6-hg-horizontal.svg", horizontal(mark(INK, RED, PAPER, "d"), INK, RED, bg=PAPER))
    write("6-hg-icon.svg", C.icon(mark(WHITE, RED, BLACK, "e"), BLACK, fill=0.74, dx=0))
    write("6-hg-icon-rot.svg", C.icon(mark(WHITE, BLACK, RED, "f"), RED, fill=0.74, dx=0))
    write("6-hg-icon-hell.svg", C.icon(mark(INK, RED, PAPER, "g"), PAPER, fill=0.74, dx=0))
    print("ok")
