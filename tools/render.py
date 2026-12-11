# Renders the dithered illustrations in assets/ (ray-marched shapes, Floyd-Steinberg dots).
# Usage: python3 tools/render.py [output_dir]
import os, sys
import numpy as np
from PIL import Image

W, H = 300, 160          # dot grid
DOT = 3                  # px per cell in output
INK = (44, 48, 46)
OUT = (sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')) + '/'
os.makedirs(OUT, exist_ok=True)

def norm(v):
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)

def ellipsoid(p, c, r):
    q = (p - c) / r
    k0 = np.linalg.norm(q, axis=-1)
    k1 = np.linalg.norm(q / r, axis=-1)
    return k0 * (k0 - 1.0) / (k1 + 1e-9)

def cyl(p, c, rad, h):
    q = p - c
    d = np.stack([np.sqrt(q[..., 0]**2 + q[..., 2]**2) - rad, np.abs(q[..., 1]) - h], -1)
    return np.minimum(np.maximum(d[..., 0], d[..., 1]), 0) + np.linalg.norm(np.maximum(d, 0), axis=-1)

def render(sdf, cam, look, light, ground_y=None, fov=1.0, extra=None):
    ys, xs = np.mgrid[0:H, 0:W]
    u = (xs - W / 2) / H * fov * 2
    v = -(ys - H / 2) / H * fov * 2
    fwd = norm(np.array(look) - np.array(cam))
    right = norm(np.cross(fwd, [0, 1, 0]))
    up = np.cross(right, fwd)
    d = norm(fwd[None, None] + u[..., None] * right + v[..., None] * up)
    o = np.broadcast_to(np.array(cam, float), d.shape).copy()
    t = np.zeros((H, W))
    hit = np.zeros((H, W), bool)
    for _ in range(140):
        p = o + d * t[..., None]
        dist = sdf(p)
        hit |= dist < 0.002
        t = np.where(hit, t, t + dist * 0.9)
        t = np.minimum(t, 40)
    p = o + d * t[..., None]
    e = 0.002
    n = norm(np.stack([
        sdf(p + [e, 0, 0]) - sdf(p - [e, 0, 0]),
        sdf(p + [0, e, 0]) - sdf(p - [0, e, 0]),
        sdf(p + [0, 0, e]) - sdf(p - [0, 0, e])], -1))
    L = norm(np.array(light, float))
    lam = np.clip((n * L).sum(-1), 0, 1)
    # soft shadow
    sh = np.ones((H, W))
    ts = np.full((H, W), 0.03)
    for _ in range(40):
        q = p + n * 0.004 + L * ts[..., None]
        dd = sdf(q)
        sh = np.minimum(sh, np.clip(8 * dd / ts, 0, 1))
        ts += np.clip(dd, 0.02, 0.3)
    light_amt = 0.04 + 0.96 * lam * (0.3 + 0.7 * sh)
    ink = np.where(hit, 1.0 - light_amt, 0.0)
    alpha = hit.astype(float)
    # ground shadow / contact
    if ground_y is not None:
        tg = (ground_y - o[..., 1]) / d[..., 1]
        gp = o + d * tg[..., None]
        gsh = np.ones((H, W))
        ts = np.full((H, W), 0.02)
        for _ in range(40):
            q = gp + L * ts[..., None]
            dd = sdf(q)
            gsh = np.minimum(gsh, np.clip(6 * dd / ts, 0, 1))
            ts += np.clip(dd, 0.02, 0.3)
        r = np.sqrt(gp[..., 0]**2 + gp[..., 2]**2)
        fade = np.clip(1 - r / 2.6, 0, 1) ** 1.5
        g_ink = (1 - gsh) * 0.9 * fade
        ok = (~hit) & (tg > 0)
        ink = np.where(ok, g_ink, ink)
        alpha = np.where(ok, fade, alpha)
    if extra is not None:
        ink, alpha = extra(ink, alpha, u, v)
    return ink, alpha

def dither(ink, alpha, seed=1, scatter=0.0):
    rng = np.random.default_rng(seed)
    img = ink.copy() * (0.55 + 0.45 * alpha)
    out = np.zeros_like(img)
    h, w = img.shape
    for y in range(h):
        for x in range(w):
            old = img[y, x]
            new = 1.0 if old > 0.5 else 0.0
            out[y, x] = new
            err = old - new
            if x + 1 < w: img[y, x + 1] += err * 7 / 16
            if y + 1 < h:
                if x > 0: img[y + 1, x - 1] += err * 3 / 16
                img[y + 1, x] += err * 5 / 16
                if x + 1 < w: img[y + 1, x + 1] += err * 1 / 16
    if scatter:
        out = np.maximum(out, (rng.random(out.shape) < scatter * alpha).astype(float))
    return out

def save(out, name):
    h, w = out.shape
    im = Image.new('RGBA', (w * DOT, h * DOT), (0, 0, 0, 0))
    px = np.zeros((h * DOT, w * DOT, 4), np.uint8)
    s = DOT - 1
    for y, x in zip(*np.nonzero(out)):
        px[y * DOT:y * DOT + s, x * DOT:x * DOT + s] = (*INK, 255)
    Image.fromarray(px).save(name, optimize=True)

# ── 1. Cairn ──
def cairn_sdf(p):
    stones = [((0, 0.16, 0), (0.95, 0.30, 0.78)), ((0.08, 0.66, 0.02), (0.72, 0.24, 0.58)),
              ((-0.04, 1.06, -0.03), (0.52, 0.20, 0.44)), ((0.05, 1.38, 0.0), (0.34, 0.15, 0.30)),
              ((0.0, 1.62, 0.02), (0.18, 0.11, 0.17)),
              ((1.35, 0.06, 0.55), (0.22, 0.10, 0.18)), ((-1.25, 0.05, 0.35), (0.16, 0.08, 0.15)),
              ((-0.95, 0.04, -0.7), (0.12, 0.06, 0.1)), ((1.0, 0.04, -0.6), (0.1, 0.05, 0.09))]
    d = np.full(p.shape[:-1], 1e9)
    for c, r in stones:
        d = np.minimum(d, ellipsoid(p, np.array(c), np.array(r)))
    return d

ink, a = render(cairn_sdf, cam=(2.6, 2.4, 4.6), look=(0, 0.72, 0), light=(-0.6, 0.9, 0.45), ground_y=-0.1, fov=0.26)
save(dither(ink, a, scatter=0.0), OUT + 'cairn.png')

# ── 2. Candle ──
def candle_sdf(p):
    d = cyl(p, np.array([0, 0.75, 0]), 0.26, 0.75)
    d = np.minimum(d, cyl(p, np.array([0, 0.02, 0]), 0.95, 0.03))
    d = np.minimum(d, cyl(p, np.array([0, 0.09, 0]), 0.42, 0.06))
    d = np.minimum(d, cyl(p, np.array([0, 1.56, 0]), 0.015, 0.07))
    d = np.minimum(d, ellipsoid(p, np.array([0, 1.83, 0]), np.array([0.08, 0.2, 0.08])))
    # book beside
    q = p - np.array([1.35, 0.14, 0.25])
    box = np.maximum(np.maximum(np.abs(q[..., 0]) - 0.62, np.abs(q[..., 1]) - 0.12), np.abs(q[..., 2]) - 0.45)
    d = np.minimum(d, box)
    q = p - np.array([1.30, 0.36, 0.2])
    box2 = np.maximum(np.maximum(np.abs(q[..., 0]) - 0.5, np.abs(q[..., 1]) - 0.09), np.abs(q[..., 2]) - 0.38)
    return np.minimum(d, box2)

ink, a = render(candle_sdf, cam=(2.4, 2.1, 4.8), look=(0.45, 0.8, 0), light=(-0.5, 0.95, 0.5), ground_y=-0.01, fov=0.27)
save(dither(ink, a), OUT + 'candle.png')

# ── 3. Open book on a stand ──
def book_sdf(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    ax = np.abs(x)
    surf = 0.55 + 0.28 * np.sqrt(np.clip(ax, 0, 1.2)) - 0.12 * ax**2   # curved pages
    page = np.maximum(np.maximum(y - surf, (surf - 0.22) - y), np.maximum(ax - 1.25, np.abs(z) - 0.85))
    d = page * 0.6
    q = p - np.array([0, 0.2, 0])
    base = np.maximum(np.maximum(np.abs(q[..., 0]) - 1.32, np.abs(q[..., 1]) - 0.2), np.abs(q[..., 2]) - 0.92)
    d = np.minimum(d, base)
    # ribbon
    q = p - np.array([0.05, 0.4, 0.92])
    rib = np.maximum(np.maximum(np.abs(q[..., 0]) - 0.035, np.abs(q[..., 1]) - 0.38), np.abs(q[..., 2]) - 0.01)
    return np.minimum(d, rib)

ink, a = render(book_sdf, cam=(1.6, 3.0, 4.8), look=(0, 0.3, 0), light=(-0.5, 0.9, 0.5), ground_y=0.0, fov=0.31)
save(dither(ink, a), OUT + 'book.png')

# ── 4. small mark: cairn mini ──
W, H = 70, 70
ink, a = render(cairn_sdf, cam=(2.4, 2.0, 4.2), look=(0, 0.8, 0), light=(-0.6, 0.9, 0.45), ground_y=None, fov=0.24)
save(dither(ink, a), OUT + 'mark.png')
print('ok')
