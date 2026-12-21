#!/usr/bin/env python3
"""Atrium's ornament: 1-bit woodcut initials (white vine on a solid ground, after the Renaissance
printers) and the narrow page borders. Drawn here, not traced; letterforms from open fonts (OFL).

  python3 pipeline/ornament.py <fonts dir>   ->  static/ornament/*.svg
"""
import math, random, sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FONTS = Path(sys.argv[1])
G, S = 44, 8                     # grid, supersampling


def font(name, px, wght=None):
    f = ImageFont.truetype(str(FONTS / name), px)
    if wght:
        try: f.set_variation_by_axes([wght])
        except Exception: pass
    return f


def scroll(d, cx, cy, r, turns, start, way, w):
    """One spiral of vine, thinning toward the middle, with small leaves on its outer side."""
    n, pts = int(60 * turns), []
    for i in range(n + 1):
        t = i / n
        a = start + way * t * turns * 2 * math.pi
        rr = r * (1 - 0.86 * t)
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a), a, rr))
    for (x0, y0, *_), (x1, y1, *_) in zip(pts, pts[1:]):
        d.line((x0, y0, x1, y1), fill=255, width=int(w))
    for i in range(4, n - 6, 9):
        x, y, a, rr = pts[i]
        if rr < r * .3: break
        for side in (1,):
            b = a + way * .55
            lx, ly = x + math.cos(b) * 2.1 * S * side, y + math.sin(b) * 2.1 * S * side
            d.ellipse((lx - 1.05 * S, ly - 1.05 * S, lx + 1.05 * S, ly + 1.05 * S), fill=255)
    x, y, *_ = pts[-1]
    d.ellipse((x - 1.5 * S, y - 1.5 * S, x + 1.5 * S, y + 1.5 * S), fill=255)


def initial(ch, f, seed):
    N = G * S
    rnd = random.Random(seed)
    vine = Image.new('L', (N, N), 0)
    d = ImageDraw.Draw(vine)
    q = N / 4
    flip = 1 if rnd.random() < .5 else -1
    for i, (cx, cy) in enumerate(((q, q), (3 * q, q), (q, 3 * q), (3 * q, 3 * q))):
        way = flip * (1 if i in (0, 3) else -1)
        scroll(d, cx + (q * .06 if cx < N / 2 else -q * .06), cy + (q * .06 if cy < N / 2 else -q * .06), q * .84, 1.5, math.radians((45, 135, 315, 225)[i]) + rnd.uniform(-.25, .25), way, 1.15 * S)
    letter = Image.new('L', (N, N), 0)
    ld = ImageDraw.Draw(letter)
    x0, y0, x1, y1 = ld.textbbox((0, 0), ch, font=f)
    k = min((N * .74) / (y1 - y0), (N * .74) / (x1 - x0))
    big = f.font_variant(size=int(f.size * k)) if hasattr(f, 'font_variant') else f
    try: big.set_variation_by_axes(f.axes)
    except Exception: pass
    x0, y0, x1, y1 = ld.textbbox((0, 0), ch, font=big)
    ld.text(((N - (x1 - x0)) / 2 - x0, (N - (y1 - y0)) / 2 - y0), ch, fill=255, font=big)
    moat = letter.filter(ImageFilter.MaxFilter(int(2.6 * S) | 1))
    vine = ImageChops.subtract(vine, moat)
    white = ImageChops.lighter(vine, letter)
    small = white.resize((G, G), Image.BOX)
    px = small.load()
    rows = []
    for y in range(G):
        row = ''
        for x in range(G):
            e = min(x, y, G - 1 - x, G - 1 - y)
            if e == 0: row += '1'
            elif e == 1: row += '0'
            else: row += '0' if (px[x, y] > 118 and e > 2) else '1'
        rows.append(row)
    return rows


def path(rows):
    """Horizontal runs as one SVG path."""
    out = []
    for y, r in enumerate(rows):
        x = 0
        while x < len(r):
            if r[x] == '1':
                a = x
                while x < len(r) and r[x] == '1': x += 1
                out.append(f'M{a} {y}h{x - a}v1H{a}z')
            else: x += 1
    return ''.join(out)


def border(kind):
    """A strip 12 px wide that repeats: a stem that sways, with a leaf in every bend."""
    W, H = 14, {'vine': 40, 'olive': 32}[kind]
    im = Image.new('L', (W * S, H * S * 3), 0)
    d = ImageDraw.Draw(im)
    pts = [(W * S / 2 + math.sin(t / 60 * 2 * math.pi) * 2.6 * S, t / 60 * H * S) for t in range(0, 181)]
    d.line(pts, fill=255, width=int(1.2 * S), joint='curve')
    for k in range(3):
        for half, side in ((.25, -1), (.75, 1)):
            y = (k + half) * H * S
            x = W * S / 2 + math.sin(half * 2 * math.pi) * 2.6 * S
            if kind == 'vine':
                cx = x + side * 4.1 * S
                for dx, dy, r in ((0, -1.5, 1.35), (0, 1.5, 1.35), (side * 1.7, 0, 1.35), (side * -1.4, 0, 1.0)):
                    d.ellipse((cx + dx * S - r * S, y + dy * S - r * S, cx + dx * S + r * S, y + dy * S + r * S), fill=255)
                tx, ty = x - side * 3.2 * S, y + 4 * S
                d.ellipse((tx - S * .9, ty - S * .9, tx + S * .9, ty + S * .9), fill=255)
            else:
                for dy, sgn in ((-3, -1), (3, 1)):
                    d.ellipse((x + side * 3.4 * S - 2.4 * S, y + dy * S - 1.1 * S, x + side * 3.4 * S + 2.4 * S, y + dy * S + 1.1 * S), fill=255)
                tx = x + side * 3.6 * S
                d.ellipse((tx - S * 1.2, y - S * 1.2, tx + S * 1.2, y + S * 1.2), fill=255)
    im = im.crop((0, H * S, W * S, 2 * H * S)).resize((W, H), Image.BOX)
    p = im.load()
    return ['1' + '0' * 1 + ''.join('1' if p[x, y] > 120 else '0' for x in range(W)) + '0' * 1 + '1' for y in range(H)]


latin = font('UncialAntiqua-Regular.ttf', 200)
greek = font('GentiumBookPlus-Bold.ttf', 200)
sets = [(latin, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'), (greek, 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ')]
rows = {ch: initial(ch, f, ord(ch)) for f, chars in sets for ch in chars}
# One small SVG each, used as a CSS mask so the theme supplies the colour. Greek files take the code point.
out = ROOT / 'static/ornament'; out.mkdir(parents=True, exist_ok=True)
svg = lambda r: f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {len(r[0])} {len(r)}" width="{len(r[0])}" height="{len(r)}" shape-rendering="crispEdges"><path d="{path(r)}"/></svg>'
for ch, r in rows.items():
    (out / f'{ch if ch.isascii() else format(ord(ch), "x")}.svg').write_text(svg(r))
b = {k: border(k) for k in ('vine', 'olive')}
for k, r in b.items():
    (out / f'{k}.svg').write_text(svg(r))

if len(sys.argv) > 2:            # contact sheet for looking at
    cols = 13; Z = 2
    sheet = Image.new('RGB', (cols * (G * Z + 12) + 120, (len(rows) // cols + 1) * (G * Z + 12)), '#EDEAE6')
    sp = sheet.load()
    def blit(r, ox, oy, z, c):
        for y, line in enumerate(r):
            for x, v in enumerate(line):
                if v == '1':
                    for i in range(z):
                        for j in range(z): sp[ox + x * z + i, oy + y * z + j] = c
    for i, r in enumerate(rows.values()): blit(r, 6 + (i % cols) * (G * Z + 12), 6 + (i // cols) * (G * Z + 12), Z, (142, 58, 44))
    for i, r in enumerate(b.values()):
        for k in range(sheet.height // (len(r) * 2)): blit(r, cols * (G * Z + 12) + 10 + i * 50, k * len(r) * 2, 2, (170, 164, 154))
    sheet.save(sys.argv[2])
print({k: len(v) for k, v in rows.items()}.__len__(), 'initials', sum(len(path(v)) for v in rows.values()), 'bytes')
