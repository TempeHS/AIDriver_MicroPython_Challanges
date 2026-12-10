"""Put the omni wheel on the caster axle in an existing step image."""
import math
import numpy as np
from PIL import Image, ImageChops
import render3d as r, compose_lib as L

C30, S30 = r.C30, r.S30

def proj(S, c, p):
    x, y, z = p
    return (c[0] + (x - y) * C30 * S, c[1] + ((x + y) * S30 - z) * S)

def below_band(size, band):
    """Occluder: every pixel at or above the chassis edge band's lower boundary, column by column."""
    b = np.asarray(band) > 127
    occ = np.zeros(b.shape, dtype=bool)
    for x in range(b.shape[1]):
        ys = np.nonzero(b[:, x])[0]
        if len(ys):
            occ[: ys.max() + 3, x] = True          # +3: keep the band's bottom line on top
    return Image.fromarray((occ * 255).astype(np.uint8), "L")

def add_omni(base, S, center, band_seeds=(), near_seeds=(), gap_half=11.5, flipped=False, line=None):
    sc = r.Scene(); r.omni_wheel(sc)
    lay, wz, wx = r.render(sc, S, center, base.size, line=r.LINE if line is None else line)
    out = base.copy(); out.alpha_composite(lay)
    front = Image.new("L", base.size, 0)
    if band_seeds:
        front = ImageChops.lighter(front, below_band(base.size, L.flood(base, band_seeds)))
    if near_seeds:
        front = ImageChops.lighter(front, L.grow(L.fill_holes(L.flood(base, near_seeds)), 1))
    # axle segment between the wheel's front bush and the near tab is in front of the wheel
    box = [proj(S, center, (x, y, z)) for x in (9.4, gap_half + 0.5) for y in (-3.2, 3.2) for z in (-3.2, 3.2)]
    from render3d import Scene  # noqa
    hull = _hull(box)
    front = ImageChops.lighter(front, L.grow(L.polygon_mask(base.size, hull), 1))
    out.paste(base, (0, 0), front)
    out.paste(base, (0, 0), L.colour_mask(base))
    return out

def _hull(pts):
    pts = sorted(set(pts))
    def cr(o, a, b): return (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cr(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cr(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]
