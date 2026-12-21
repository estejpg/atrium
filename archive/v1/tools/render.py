#!/usr/bin/env python3
"""Atrium illustrations: shaded shapes, dithered to 1-bit ink.

Each scene is drawn small in greys (0 = ink, 255 = paper), Atkinson-dithered
to one bit, then scaled up with hard pixel edges. Paper becomes transparent,
so a picture sits on either theme: the site inverts the ink in dark mode.

    python3 tools/render.py            # every scene into assets/
    python3 tools/render.py atrium     # one scene

Needs Pillow only.
"""
import math
import os
import random
import sys

from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets")
LIGHT = (-0.55, -0.35, 0.76)  # from the upper left, toward the viewer


# --- drawing ---------------------------------------------------------------
class Canvas:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.im = Image.new("L", (w, h), 255)
        self.px = self.im.load()
        self.d = ImageDraw.Draw(self.im)

    def mask(self, kind, box, **kw):
        m = Image.new("L", (self.w, self.h), 0)
        d = ImageDraw.Draw(m)
        getattr(d, kind)(box, fill=255, **kw)
        return m

    def paint(self, m, f):
        """Fill the pixels of mask m with grey f(x, y)."""
        bb = m.getbbox()
        if not bb:
            return
        mp = m.load()
        for y in range(bb[1], bb[3]):
            for x in range(bb[0], bb[2]):
                if mp[x, y]:
                    self.px[x, y] = max(0, min(255, int(f(x, y))))

    # shapes with shading
    def flat(self, kind, box, g, **kw):
        self.paint(self.mask(kind, box, **kw), lambda x, y: g)

    def vgrad(self, kind, box, g0, g1, y0=None, y1=None, **kw):
        bb = _bbox(box)
        y0 = bb[1] if y0 is None else y0
        y1 = bb[3] if y1 is None else y1
        span = max(1, y1 - y0)
        self.paint(self.mask(kind, box, **kw), lambda x, y: g0 + (g1 - g0) * min(1, max(0, (y - y0) / span)))

    def hgrad(self, kind, box, g0, g1, **kw):
        bb = _bbox(box)
        span = max(1, bb[2] - bb[0])
        self.paint(self.mask(kind, box, **kw), lambda x, y: g0 + (g1 - g0) * (x - bb[0]) / span)

    def cylinder(self, box, lo=40, hi=235, kind="rectangle", **kw):
        """Vertical cylinder lit from the left."""
        hi = min(hi, 224)  # keep a few dots on the lit side, or the edge vanishes
        bb = _bbox(box)
        cx, r = (bb[0] + bb[2]) / 2, max(1, (bb[2] - bb[0]) / 2)

        def f(x, y):
            nx = max(-1, min(1, (x + 0.5 - cx) / r))
            nz = math.sqrt(max(0, 1 - nx * nx))
            i = 0.12 + 0.88 * max(0, LIGHT[0] * nx + LIGHT[2] * nz)
            return lo + (hi - lo) * i

        self.paint(self.mask(kind, box, **kw), f)

    def sphere(self, box, lo=30, hi=240, kind="ellipse", **kw):
        hi = min(hi, 224)
        bb = _bbox(box)
        cx, cy = (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2
        rx, ry = max(1, (bb[2] - bb[0]) / 2), max(1, (bb[3] - bb[1]) / 2)

        def f(x, y):
            nx, ny = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
            nz = math.sqrt(max(0, 1 - nx * nx - ny * ny))
            i = 0.12 + 0.88 * max(0, LIGHT[0] * nx + LIGHT[1] * ny + LIGHT[2] * nz)
            return lo + (hi - lo) * i

        self.paint(self.mask(kind, box, **kw), f)

    def glow(self, cx, cy, r, g=255, k=1.0):
        """Lighten toward g around a point (a flame's light)."""
        for y in range(max(0, int(cy - r)), min(self.h, int(cy + r) + 1)):
            for x in range(max(0, int(cx - r)), min(self.w, int(cx + r) + 1)):
                dd = math.hypot(x - cx, y - cy) / r
                if dd < 1:
                    t = (1 - dd) ** 2 * k
                    self.px[x, y] = int(self.px[x, y] + (g - self.px[x, y]) * t)

    def line(self, pts, g=0, w=1):
        self.d.line(pts, fill=g, width=w)

    def outline(self, kind, box, g=0, w=1, **kw):
        getattr(self.d, kind)(box, outline=g, width=w, **kw)


def _bbox(box):
    if isinstance(box[0], (tuple, list)):
        xs, ys = [p[0] for p in box], [p[1] for p in box]
        return (min(xs), min(ys), max(xs) + 1, max(ys) + 1)
    return (box[0], box[1], box[2] + 1, box[3] + 1)


# --- dithering ---------------------------------------------------------------
def atkinson(im, gamma=1.0):
    w, h = im.size
    src = im.load()
    buf = [[(src[x, y] / 255.0) ** gamma * 255 for x in range(w)] for y in range(h)]
    out = Image.new("1", (w, h), 1)
    op = out.load()
    for y in range(h):
        row = buf[y]
        for x in range(w):
            old = row[x]
            new = 255 if old >= 128 else 0
            op[x, y] = 1 if new else 0
            err = (old - new) / 8
            for dx, dy in ((1, 0), (2, 0), (-1, 1), (0, 1), (1, 1), (0, 2)):
                xx, yy = x + dx, y + dy
                if 0 <= xx < w and yy < h:
                    buf[yy][xx] += err
    return out


def save(c, name, scale=2, gamma=1.0):
    bits = atkinson(c.im, gamma)
    w, h = bits.size
    rgba = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    bp, rp = bits.load(), rgba.load()
    for y in range(h):
        for x in range(w):
            if not bp[x, y]:
                rp[x, y] = (17, 18, 17, 255)
    rgba = rgba.resize((w * scale, h * scale), Image.NEAREST)
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name + ".png")
    rgba.save(path, optimize=True)
    print("wrote", os.path.relpath(path), rgba.size)


# --- pieces ------------------------------------------------------------------
def column(c, x, top, bottom, w, cap=True):
    """A Doric column: shaft, capital, base."""
    c.cylinder((x, top + 4, x + w, bottom - 3), 60, 238)
    for i in range(1, 4):  # flutes
        fx = x + int(w * i / 4)
        c.line([(fx, top + 6), (fx, bottom - 5)], g=150)
    if cap:
        c.flat("rectangle", (x - 2, top, x + w + 2, top + 2), 230)
        c.flat("rectangle", (x - 1, top + 3, x + w + 1, top + 4), 120)
    c.flat("rectangle", (x - 2, bottom - 2, x + w + 2, bottom), 170)


def flame(c, cx, base, h=12, w=4):
    pts = [(cx, base - h)]
    for i in range(1, 9):
        t = i / 8
        pts.append((cx + w * math.sin(t * math.pi) * (1 - t * 0.3), base - h + h * t))
    for i in range(8, 0, -1):
        t = i / 8
        pts.append((cx - w * math.sin(t * math.pi) * (1 - t * 0.3), base - h + h * t))
    c.flat("polygon", pts, 250)
    c.d.polygon(pts, outline=40)
    c.flat("ellipse", (cx - 1, base - h * 0.45, cx + 1, base - 1), 70)


def book_closed(c, x, y, w, h, spine=4, cover=70):
    c.flat("rectangle", (x, y + 3, x + w, y + h), 225)  # page block
    for i in range(y + 5, y + h, 2):
        c.line([(x + spine, i), (x + w - 1, i)], g=190)
    c.vgrad("rectangle", (x - 1, y, x + w + 1, y + 3), cover + 40, cover)
    c.vgrad("rectangle", (x - 1, y + h, x + w + 1, y + h + 2), cover, cover - 30)
    c.cylinder((x - 2, y, x + spine, y + h + 2), 20, cover + 70)


# --- scenes ------------------------------------------------------------------
def scene_atrium():
    """A courtyard: colonnade, open sky, a fountain in the middle."""
    W, H = 320, 180
    c = Canvas(W, H)
    hz = 122
    vp = (160, 70)
    # floor in perspective
    c.vgrad("rectangle", (0, hz, W - 1, H - 1), 205, 120)
    for i in range(-14, 15):
        bx = 160 + i * 34
        c.line([(160 + (bx - 160) * (0.08), hz), (bx, H - 1)], g=150)
    y = hz
    k = 3.0
    while y < H:
        c.line([(0, int(y)), (W - 1, int(y))], g=150)
        k *= 1.32
        y += k
    # sunlight across the floor
    c.paint(c.mask("polygon", [(40, hz + 2), (150, hz + 2), (240, H - 1), (60, H - 1)]),
            lambda x, y: min(255, c.px[x, y] + 45))
    # back wall with arcade
    c.vgrad("rectangle", (14, 44, W - 15, hz), 165, 140)
    n = 7
    span = (W - 40) / n
    for i in range(n):
        ax = 20 + i * span
        a0, a1 = ax + 7, ax + span - 7
        c.vgrad("rectangle", (a0, 70, a1, hz - 1), 70, 40)
        c.vgrad("ellipse", (a0, 58, a1, 82), 70, 50)
        # a little light in the far arches
        c.flat("rectangle", (a0 + 3, hz - 10, a1 - 3, hz - 1), 120)
    for i in range(n + 1):
        cx = 20 + i * span
        column(c, int(cx - 4), 56, hz, 8)
    # entablature and roof
    c.vgrad("rectangle", (8, 40, W - 9, 52), 245, 200)
    c.line([(8, 52), (W - 9, 52)], g=60)
    c.line([(8, 46), (W - 9, 46)], g=150)
    for x in range(10, W - 10, 6):
        c.flat("rectangle", (x, 41, x + 2, 44), 130)  # dentils
    c.vgrad("polygon", [(4, 40), (W - 5, 40), (W - 25, 28), (24, 28)], 90, 150)
    for x in range(24, W - 24, 5):
        c.line([(x, 29), (x - 3, 39)], g=60)  # roof tiles
    # fountain
    c.flat("ellipse", (96, 136, 224, 164), 235)  # rim top
    c.vgrad("ellipse", (100, 139, 220, 161), 60, 120)  # water
    c.paint(c.mask("ellipse", (108, 141, 196, 152)), lambda x, y: c.px[x, y] + (40 if (x + y * 3) % 9 == 0 else 0))
    c.cylinder((96, 150, 224, 172), 50, 220, kind="rectangle")
    c.flat("ellipse", (96, 164, 224, 178), 90)
    c.outline("ellipse", (96, 136, 224, 164), g=50)
    c.cylinder((154, 112, 166, 152), 60, 240)
    c.sphere((140, 104, 180, 118), 50, 240)
    c.flat("ellipse", (142, 104, 178, 110), 80)
    # water jet and falling drops
    c.line([(160, 104), (160, 84)], g=210, w=2)
    random.seed(4)
    for side in (-1, 1):
        for t in range(0, 26):
            u = t / 25
            x = 160 + side * u * 38
            y = 84 + (u * 2 - 0.4) ** 2 * 36 - 6
            if random.random() < 0.8:
                c.px[int(x), int(y)] = 230
                if 0 < int(x) + 1 < W:
                    c.px[int(x) + side, int(y) + 1] = 40
    # foreground columns framing the picture
    column(c, 0, 0, H - 1, 16, cap=False)
    column(c, W - 17, 0, H - 1, 16, cap=False)
    return c


def scene_book():
    """An open book on a lectern."""
    W, H = 240, 150
    c = Canvas(W, H)
    # lectern post and foot
    c.cylinder((112, 86, 128, 140), 40, 220)
    c.vgrad("polygon", [(84, 140), (156, 140), (166, 148), (74, 148)], 120, 60)
    # slanted desk
    c.vgrad("polygon", [(46, 70), (194, 70), (206, 92), (34, 92)], 120, 50)
    # pages, curving to the gutter
    for side in (-1, 1):
        pts = []
        for i in range(0, 21):
            t = i / 20
            x = 120 + side * t * 78
            y = 70 - 14 * math.sin(t * math.pi * 0.9) - 4 * t
            pts.append((x, y))
        pts += [(120 + side * 80, 76), (120, 78)]
        c.vgrad("polygon", pts, 240, 175)
        c.d.line(pts[:21], fill=40)
        # lines of text
        for row in range(6, 30, 4):
            x0, x1 = 120 + side * 12, 120 + side * 68
            yy = 70 - row + 8
            c.line([(min(x0, x1), yy + 4), (max(x0, x1), yy + 4)], g=150)
    c.line([(120, 52), (120, 78)], g=60)
    # page edges
    c.flat("rectangle", (40, 76, 200, 80), 200)
    c.line([(40, 78), (200, 78)], g=150)
    # ribbon
    c.flat("polygon", [(122, 72), (126, 72), (128, 104), (124, 100), (120, 104)], 40)
    return c


def scene_candle():
    """A candle burning beside a closed book."""
    W, H = 240, 150
    c = Canvas(W, H)
    c.vgrad("rectangle", (0, 128, W - 1, H - 1), 190, 140)  # table
    c.line([(0, 128), (W - 1, 128)], g=90)
    book_closed(c, 120, 92, 96, 34, cover=60)
    book_closed(c, 130, 70, 78, 22, cover=110)
    # candle
    c.cylinder((60, 52, 82, 128), 80, 250)
    c.flat("ellipse", (60, 48, 82, 56), 245)
    c.flat("rectangle", (70, 44, 71, 51), 30)
    # drips
    c.flat("ellipse", (61, 54, 65, 66), 235)
    c.flat("ellipse", (77, 54, 81, 62), 200)
    # holder
    c.cylinder((44, 124, 98, 132), 40, 210, kind="ellipse")
    c.glow(71, 34, 46, 255, 0.55)
    flame(c, 71, 46, h=16, w=5)
    return c


def scene_scroll():
    """A scroll, half unrolled: the creeds."""
    W, H = 240, 150
    c = Canvas(W, H)
    c.vgrad("polygon", [(52, 34), (196, 34), (196, 112), (52, 112)], 250, 205)
    for i, y in enumerate(range(44, 106, 6)):
        x1 = 186 - (i * 7) % 30
        c.line([(66, y), (x1, y)], g=140)
    c.flat("rectangle", (66, 42, 76, 52), 60)  # an initial
    # the rolls
    c.cylinder((38, 26, 60, 120), 40, 235)
    c.cylinder((190, 26, 206, 120), 40, 235)
    for x0, x1 in ((38, 60), (190, 206)):
        c.flat("ellipse", (x0, 22, x1, 30), 220)
        c.flat("ellipse", (x0 + 4, 24, x1 - 4, 28), 120)
        c.cylinder((x0 + (x1 - x0) // 2 - 3, 12, x0 + (x1 - x0) // 2 + 3, 22), 40, 200)
        c.cylinder((x0 + (x1 - x0) // 2 - 3, 120, x0 + (x1 - x0) // 2 + 3, 132), 40, 200)
    # seal and ribbon
    c.sphere((150, 108, 168, 126), 30, 180)
    c.flat("polygon", [(154, 124), (158, 124), (154, 140), (150, 136)], 50)
    c.flat("polygon", [(160, 124), (164, 124), (168, 138), (164, 140)], 50)
    return c


def scene_dome():
    """A domed church over a colonnade: the councils."""
    W, H = 240, 150
    c = Canvas(W, H)
    c.vgrad("rectangle", (0, 132, W - 1, H - 1), 200, 150)
    # drum and dome
    c.cylinder((76, 52, 164, 76), 60, 235)
    for x in range(84, 160, 10):
        c.vgrad("ellipse", (x, 58, x + 4, 70), 40, 60)
    c.sphere((70, 10, 170, 98), 40, 245, kind="chord", start=180, end=360)
    c.d.arc((70, 10, 170, 98), 180, 360, fill=40)
    c.flat("rectangle", (118, 2, 122, 12), 70)
    c.flat("rectangle", (114, 5, 126, 7), 70)  # cross
    # body of the church
    c.vgrad("rectangle", (34, 76, 206, 132), 200, 150)
    c.vgrad("polygon", [(28, 78), (120, 56), (212, 78)], 235, 170)
    c.d.polygon([(28, 78), (120, 56), (212, 78)], outline=60)
    for i in range(6):
        column(c, 44 + i * 30, 84, 132, 7)
    for i in range(5):
        x = 54 + i * 30
        c.vgrad("rectangle", (x, 96, x + 16, 131), 50, 30)
        c.vgrad("ellipse", (x, 90, x + 16, 102), 50, 40)
    c.line([(28, 80), (212, 80)], g=60)
    c.line([(20, 132), (220, 132)], g=60)
    return c


def scene_keys():
    """Two crossed keys: the Catechism."""
    W, H = 240, 150
    c = Canvas(W, H)

    def key(angle, lo, hi):
        ca, sa = math.cos(angle), math.sin(angle)
        cx, cy = 120, 75

        def tr(pts):
            return [(cx + x * ca - y * sa, cy + x * sa + y * ca) for x, y in pts]

        shaft = tr([(-60, -3), (52, -3), (52, 3), (-60, 3)])
        c.vgrad("polygon", shaft, hi, lo)
        c.d.polygon(shaft, outline=30)
        bow = tr([(-78 + 18 * math.cos(t / 12 * math.tau), 18 * math.sin(t / 12 * math.tau)) for t in range(12)])
        c.vgrad("polygon", bow, hi, lo)
        c.d.polygon(bow, outline=30)
        hole = tr([(-78 + 8 * math.cos(t / 10 * math.tau), 8 * math.sin(t / 10 * math.tau)) for t in range(10)])
        c.flat("polygon", hole, 255)
        c.d.polygon(hole, outline=40)
        bit = tr([(30, 3), (52, 3), (52, 22), (46, 22), (46, 14), (40, 14), (40, 22), (30, 22)])
        c.vgrad("polygon", bit, hi, lo)
        c.d.polygon(bit, outline=30)

    key(math.radians(32), 80, 245)
    key(math.radians(148), 40, 190)
    c.sphere((112, 67, 128, 83), 40, 220)
    return c


def scene_lamp():
    """An oil lamp: a lamp unto my feet. Confessions."""
    W, H = 240, 150
    c = Canvas(W, H)
    c.vgrad("rectangle", (0, 126, W - 1, H - 1), 195, 140)
    c.line([(0, 126), (W - 1, 126)], g=90)
    body = [(66, 104)] + [(66 + t, 104 - 22 * math.sin(math.pi * t / 108)) for t in range(0, 109, 6)] + [(174, 104), (190, 92), (194, 96), (176, 114)]
    body += [(176 - t, 114 + 6 * math.sin(math.pi * t / 110)) for t in range(0, 111, 6)] + [(52, 110), (40, 102), (48, 96)]
    c.sphere(body, 50, 240, kind="polygon")
    c.d.polygon(body, outline=40)
    c.flat("ellipse", (106, 84, 132, 92), 50)  # filling hole
    c.cylinder((110, 112, 128, 126), 40, 200)
    c.glow(186, 70, 54, 255, 0.6)
    flame(c, 186, 90, h=20, w=6)
    return c


def scene_sun():
    """Sun rising over hills: the light that reaches every nation."""
    W, H = 240, 150
    c = Canvas(W, H)
    for a in range(0, 180, 12):
        r = math.radians(a + 6)
        c.flat("polygon", [(120, 100), (120 + 130 * math.cos(r - 0.07), 100 - 130 * math.sin(r - 0.07)),
                           (120 + 130 * math.cos(r + 0.07), 100 - 130 * math.sin(r + 0.07))], 215)
    c.sphere((84, 64, 156, 136), 170, 255)
    c.vgrad("polygon", [(0, 112)] + [(x, 104 - 12 * math.sin(x / 40)) for x in range(0, 241, 8)] + [(240, 150), (0, 150)], 140, 70)
    c.vgrad("polygon", [(0, 126)] + [(x, 122 - 8 * math.sin(x / 26 + 2)) for x in range(0, 241, 8)] + [(240, 150), (0, 150)], 90, 30)
    return c


def scene_bread():
    """A loaf and a cup: the Didache's thanksgiving."""
    W, H = 240, 150
    c = Canvas(W, H)
    c.vgrad("rectangle", (0, 124, W - 1, H - 1), 200, 150)
    c.line([(0, 124), (W - 1, 124)], g=90)
    # loaf
    c.sphere((36, 74, 130, 130), 40, 240)
    c.flat("rectangle", (30, 124, 136, 130), 255)
    for x in (58, 80, 102):
        c.d.arc((x - 6, 84, x + 10, 104), 200, 330, fill=60, width=2)
    c.line([(36, 124), (130, 124)], g=60)
    # cup
    bowl = [(146, 40), (214, 40), (206, 62), (192, 74), (168, 74), (154, 62)]
    c.cylinder(bowl, 40, 230, kind="polygon")
    c.flat("ellipse", (146, 35, 214, 45), 70)
    c.cylinder((175, 74, 185, 110), 50, 220)
    c.sphere((170, 86, 190, 96), 40, 220)
    c.cylinder(((150, 124), (210, 124), (194, 110), (166, 110)), 40, 220, kind="polygon")
    return c


def scene_quill():
    """Ink and quill: the lexicon."""
    W, H = 240, 150
    c = Canvas(W, H)
    c.vgrad("rectangle", (0, 126, W - 1, H - 1), 200, 150)
    c.line([(0, 126), (W - 1, 126)], g=90)
    c.vgrad("polygon", [(30, 128), (160, 128), (176, 112), (46, 112)], 250, 220)  # paper
    for y in (117, 121):
        c.line([(56, y), (150, y)], g=150)
    c.cylinder((150, 84, 196, 126), 30, 180, kind="ellipse")
    c.cylinder((162, 70, 184, 88), 30, 200)
    c.flat("ellipse", (160, 66, 186, 74), 40)
    # feather
    pts = [(176, 70), (132, 8), (120, 2), (124, 16), (170, 72)]
    c.vgrad("polygon", pts, 215, 120)
    c.d.polygon(pts, outline=40)
    c.d.line([(176, 70), (122, 4)], fill=40)
    for i in range(1, 12):
        t = i / 12
        x, y = 176 - 54 * t, 70 - 66 * t
        c.line([(x, y), (x - 10, y + 4)], g=120)
    return c


def scene_lantern():
    """A lantern: search."""
    W, H = 240, 150
    c = Canvas(W, H)
    c.d.arc((100, 4, 140, 34), 180, 360, fill=40, width=3)
    c.vgrad("polygon", [(96, 24), (144, 24), (154, 36), (86, 36)], 70, 40)
    c.vgrad("rectangle", (92, 36, 148, 116), 235, 200)
    c.glow(120, 76, 60, 255, 0.5)
    for x in (92, 120, 147):
        c.flat("rectangle", (x - 2, 36, x + 1, 116), 50)
    flame(c, 120, 92, h=26, w=8)
    c.cylinder((86, 116, 154, 128), 40, 200)
    return c


def scene_plinth():
    """A broken column on its base: nothing here."""
    W, H = 240, 150
    c = Canvas(W, H)
    c.vgrad("rectangle", (0, 132, W - 1, H - 1), 200, 150)
    c.cylinder((90, 54, 150, 124), 50, 240)
    c.line([(90, 56), (90, 124)], g=40)
    for i in range(1, 6):
        x = 90 + 10 * i
        c.line([(x, 60), (x, 122)], g=150)
    c.flat("polygon", [(90, 54), (104, 46), (114, 56), (128, 44), (140, 58), (150, 50), (150, 60), (90, 60)], 255)
    c.d.line([(90, 58), (104, 50), (114, 58), (128, 48), (140, 60), (150, 54)], fill=40)
    c.vgrad("rectangle", (80, 124, 160, 132), 220, 140)
    c.cylinder((168, 120, 208, 132), 50, 240)  # fallen piece
    return c


SCENES = {
    "atrium": (scene_atrium, 2),
    "book": (scene_book, 2),
    "candle": (scene_candle, 2),
    "scroll": (scene_scroll, 2),
    "dome": (scene_dome, 2),
    "keys": (scene_keys, 2),
    "lamp": (scene_lamp, 2),
    "sun": (scene_sun, 2),
    "bread": (scene_bread, 2),
    "quill": (scene_quill, 2),
    "lantern": (scene_lantern, 2),
    "plinth": (scene_plinth, 2),
}

# The mark: a pediment on two columns, drawn as pixels. Written to an SVG so
# it takes the text colour.
MARK = [
    "......####......",
    "....########....",
    "..############..",
    "################",
    "................",
    "################",
    ".##..........##.",
    ".##...####...##.",
    ".##..##..##..##.",
    ".##..##..##..##.",
    ".##..##..##..##.",
    ".##..##..##..##.",
    ".##..........##.",
    "################",
    "................",
    "################",
]


def write_mark():
    rects = []
    for y, row in enumerate(MARK):
        x = 0
        while x < len(row):
            if row[x] == "#":
                x0 = x
                while x < len(row) and row[x] == "#":
                    x += 1
                rects.append(f'<rect x="{x0}" y="{y}" width="{x - x0}" height="1"/>')
            else:
                x += 1
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges" fill="currentColor">'
           + "".join(rects) + "</svg>\n")
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "mark.svg"), "w") as f:
        f.write(svg)
    fav = svg.replace('fill="currentColor"', 'fill="#262826"')
    with open(os.path.join(OUT, "favicon.svg"), "w") as f:
        f.write(fav)
    print("wrote assets/mark.svg, assets/favicon.svg")


if __name__ == "__main__":
    names = sys.argv[1:] or list(SCENES)
    for n in names:
        fn, scale = SCENES[n]
        save(fn(), n, scale)
    if not sys.argv[1:]:
        write_mark()
