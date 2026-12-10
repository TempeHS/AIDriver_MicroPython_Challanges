"""Omni wheel line drawing by z-buffer rendering + edge extraction (clean hidden lines).

Usage: python3 omni3d.py out.png [final_width]
Same isometric projection as the motor/bracket drawings; axle along x (screen down-right).
"""
import math, sys
import numpy as np
from PIL import Image

OUT = sys.argv[1]
FINAL_W = int(sys.argv[2]) if len(sys.argv) > 2 else 400
SS = 4                                   # supersampling
S = 4.2 * SS                             # px per mm at render resolution
LINE = 5                                 # line width at render resolution (~1.25 px final)
C30, S30 = math.cos(math.radians(30)), math.sin(math.radians(30))

tris, ids = [], []
_next = [1]
def new_id():
    _next[0] += 1
    return _next[0]
NAMED = {}
def nid(name):
    if name not in NAMED:
        NAMED[name] = new_id()
    return NAMED[name]

def add_quad(a, b, c, d, i):
    tris.append((a, b, c)); ids.append(i)
    tris.append((a, c, d)); ids.append(i)

def rev(o, ax, e1, e2, prof, i, n=180, a0=0.0, a1=2 * math.pi):
    """Surface of revolution: profile [(s, r), ...] about axis o + s*ax."""
    o, ax, e1, e2 = map(np.array, (o, ax, e1, e2))
    rings = []
    for s, r in prof:
        ring = []
        for k in range(n + 1):
            a = a0 + (a1 - a0) * k / n
            ring.append(o + s * ax + r * (math.cos(a) * e1 + math.sin(a) * e2))
        rings.append(ring)
    for p in range(len(rings) - 1):
        for k in range(n):
            add_quad(rings[p][k], rings[p][k + 1], rings[p + 1][k + 1], rings[p + 1][k], i)

X = (1, 0, 0); Y = (0, 1, 0); Z = (0, 0, 1); O = (0, 0, 0)

# ---------------- geometry (mm) ----------------
N = 10                 # rollers
WID = 14.0             # disc width
R = 17.0               # disc radius
R_CORE = 13.6          # slot floor
BORE = 3.2
RC, RMAX, REND, HALF = 17.1, 3.2, 2.3, 3.5      # roller centre radius, radii, half-length
XC = WID / 2
SX0, SX1 = XC - RMAX - 0.6, XC + RMAX + 0.6     # slot walls across the rim
SLOT_HALF = (HALF + 0.6) / RC                   # slot half-angle
thetas = [2 * math.pi * k / N + math.pi / N for k in range(N)]

# body: core, two flanges, lands between slots
rev(O, X, Y, Z, [(0, R_CORE), (WID, R_CORE)], nid("core"))
rev(O, X, Y, Z, [(0, R), (SX0, R)], nid("rim"))
rev(O, X, Y, Z, [(SX1, R), (WID, R)], nid("rim"))
rev(O, X, Y, Z, [(SX0, R_CORE), (SX0, R)], nid("wall0"))
rev(O, X, Y, Z, [(SX1, R_CORE), (SX1, R)], nid("wall1"))
rev(O, X, Y, Z, [(0, BORE), (0, R)], nid("back"))
rev(O, X, Y, Z, [(WID, BORE), (WID, R - 1.5)], nid("face"))
rev(O, X, Y, Z, [(WID, R - 1.5), (WID, R)], nid("face_edge"))     # gives the face its edge ring line
for k in range(N):
    ta = thetas[k] + SLOT_HALF
    tb = thetas[(k + 1) % N] - SLOT_HALF + (2 * math.pi if k == N - 1 else 0)
    rev(O, X, Y, Z, [(SX0, R), (SX1, R)], nid("rim"), n=24, a0=ta, a1=tb)
    for t, tag in ((ta, "a"), (tb, "b")):
        c, s = math.cos(t), math.sin(t)
        p = lambda x, r: np.array((x, r * c, r * s))
        add_quad(p(SX0, R_CORE), p(SX1, R_CORE), p(SX1, R), p(SX0, R), nid(f"land{k}{tag}"))
# bore through body and bush
rev(O, X, Y, Z, [(-0.5, BORE), (WID + 2.6, BORE)], nid("bore"))
# centre bush
rev(O, X, Y, Z, [(WID, 6.8), (WID + 2.6, 6.8)], nid("bush"))
rev(O, X, Y, Z, [(WID + 2.6, BORE), (WID + 2.6, 6.8)], nid("bushface"))
# rollers: barrels on axes tangent to the rim
for k, t in enumerate(thetas):
    c, s = math.cos(t), math.sin(t)
    o = (XC, RC * c, RC * s)
    ax = (0, -s, c)
    e2 = (0, c, s)
    prof = [(-HALF + 2 * HALF * i / 16, REND + (RMAX - REND) * (1 - ((-HALF + 2 * HALF * i / 16) / HALF) ** 2))
            for i in range(17)]
    rid = new_id()
    rev(o, ax, X, e2, prof, rid, n=48)
    rev(o, ax, X, e2, [(-HALF, 0), (-HALF, REND)], new_id(), n=48)
    rev(o, ax, X, e2, [(HALF, 0), (HALF, REND)], new_id(), n=48)

# ---------------- rasterise ----------------
T = np.array(tris, dtype=float)                       # (n, 3, 3)
I = np.array(ids)
sx = (T[..., 0] - T[..., 1]) * C30 * S
sy = ((T[..., 0] + T[..., 1]) * S30 - T[..., 2]) * S
dz = T[..., 0] + T[..., 1] + T[..., 2]                # larger = nearer the viewer
pad = 10 * SS
minx, miny = sx.min() - pad, sy.min() - pad
sx -= minx; sy -= miny
Wd, Ht = int(math.ceil(sx.max() + pad)), int(math.ceil(sy.max() + pad))
zbuf = np.full((Ht, Wd), -1e9)
idb = np.zeros((Ht, Wd), dtype=np.int32)

for t in range(len(T)):
    x0, x1, x2 = sx[t]; y0, y1, y2 = sy[t]
    area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
    if abs(area) < 1e-9:
        continue
    bx0, bx1 = int(max(0, math.floor(min(x0, x1, x2)))), int(min(Wd - 1, math.ceil(max(x0, x1, x2))))
    by0, by1 = int(max(0, math.floor(min(y0, y1, y2)))), int(min(Ht - 1, math.ceil(max(y0, y1, y2))))
    gx, gy = np.meshgrid(np.arange(bx0, bx1 + 1) + 0.5, np.arange(by0, by1 + 1) + 0.5)
    w0 = ((x1 - gx) * (y2 - gy) - (x2 - gx) * (y1 - gy)) / area
    w1 = ((x2 - gx) * (y0 - gy) - (x0 - gx) * (y2 - gy)) / area
    w2 = 1 - w0 - w1
    inside = (w0 >= -1e-6) & (w1 >= -1e-6) & (w2 >= -1e-6)
    if not inside.any():
        continue
    d = w0 * dz[t, 0] + w1 * dz[t, 1] + w2 * dz[t, 2]
    sub_z = zbuf[by0:by1 + 1, bx0:bx1 + 1]
    sub_i = idb[by0:by1 + 1, bx0:bx1 + 1]
    upd = inside & (d > sub_z)
    sub_z[upd] = d[upd]
    sub_i[upd] = I[t]

# fill hairline cracks between triangles (pixels a surface should have covered)
for _ in range(2):
    for dy, dx in ((1, 0), (0, 1), (1, 1), (1, -1)):
        pi = np.roll(np.roll(idb, dy, 0), dx, 1); ni = np.roll(np.roll(idb, -dy, 0), -dx, 1)
        pz = np.roll(np.roll(zbuf, dy, 0), dx, 1); nz = np.roll(np.roll(zbuf, -dy, 0), -dx, 1)
        crack = (pi == ni) & (pi > 0) & (idb != pi) & (zbuf < np.minimum(pz, nz) - 0.3)
        idb[crack] = pi[crack]; zbuf[crack] = (pz[crack] + nz[crack]) / 2

# ---------------- edges: where the visible surface changes ----------------
edge = np.zeros_like(idb, dtype=bool)
for dy, dx in ((0, 1), (1, 0)):          # image is padded, so wrap-around from roll is harmless
    nb_i = np.roll(np.roll(idb, -dy, 0), -dx, 1)
    nb_z = np.roll(np.roll(zbuf, -dy, 0), -dx, 1)
    edge |= (idb != nb_i) | ((idb == nb_i) & (idb > 0) & (np.abs(zbuf - nb_z) > 1.5))
# thicken
r = LINE // 2
thick = np.zeros_like(edge)
for oy in range(-r, r + 1):
    for ox in range(-r, r + 1):
        if ox * ox + oy * oy <= r * r + 1:
            thick |= np.roll(np.roll(edge, oy, 0), ox, 1)
img = np.where(thick, 0, 255).astype(np.uint8)
im = Image.fromarray(img, "L")
im = im.resize((FINAL_W, round(Ht * FINAL_W / Wd)), Image.LANCZOS)
im.save(OUT)
print("render", Wd, Ht, "triangles", len(T))
