"""Tiny z-buffer line renderer in the assembly-guide isometric projection.

World axes: x -> screen down-right (axles / motor shafts), y -> screen down-left, z -> up.
render() returns an RGBA layer (white faces, black edges, transparent elsewhere) plus,
per output pixel, the world z of the visible surface (for occlusion decisions).
"""
import math
import numpy as np
from PIL import Image

C30, S30 = math.cos(math.radians(30)), math.sin(math.radians(30))
X, Y, Z, O = (1, 0, 0), (0, 1, 0), (0, 0, 1), (0, 0, 0)


# Line weight matching the original drawings (about 1.1 px of ink per line, measured on step_1-4.png).
# With ss=4 the pen comes in steps: 0.6-0.7 is too light (~0.9 px), 0.75 matches, 1.0+ is too heavy.
LINE = 0.75


class Scene:
    def __init__(self):
        self.tris, self.ids, self._next, self.named = [], [], 1, {}

    def new_id(self):
        self._next += 1
        return self._next

    def nid(self, name):
        if name not in self.named:
            self.named[name] = self.new_id()
        return self.named[name]

    def quad(self, a, b, c, d, i):
        self.tris += [(a, b, c), (a, c, d)]
        self.ids += [i, i]

    def rev(self, o, ax, e1, e2, prof, i, n=180, a0=0.0, a1=2 * math.pi, id_fn=None):
        """Surface of revolution, profile [(s, r)...] about o + s*ax. id_fn(k, p) may vary the id."""
        o, ax, e1, e2 = map(np.asarray, (o, ax, e1, e2))
        rings = [[o + s * ax + r * (math.cos(a0 + (a1 - a0) * k / n) * e1 + math.sin(a0 + (a1 - a0) * k / n) * e2)
                  for k in range(n + 1)] for s, r in prof]
        for p in range(len(rings) - 1):
            for k in range(n):
                self.quad(rings[p][k], rings[p][k + 1], rings[p + 1][k + 1], rings[p + 1][k],
                          id_fn(k, p) if id_fn else i)


def render(scene, scale, origin, canvas, ss=4, line=LINE):
    """scale: px per mm in the output; origin: output pixel of world (0,0,0); canvas: (w, h)."""
    S = scale * ss
    T = np.array(scene.tris, dtype=float)
    I = np.array(scene.ids)
    sx = (T[..., 0] - T[..., 1]) * C30 * S + origin[0] * ss
    sy = ((T[..., 0] + T[..., 1]) * S30 - T[..., 2]) * S + origin[1] * ss
    dz = T[..., 0] + T[..., 1] + T[..., 2]
    Wd, Ht = canvas[0] * ss, canvas[1] * ss
    zbuf = np.full((Ht, Wd), -1e9)
    idb = np.zeros((Ht, Wd), dtype=np.int32)
    for t in range(len(T)):
        x0, x1, x2 = sx[t]; y0, y1, y2 = sy[t]
        area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(area) < 1e-9:
            continue
        bx0, bx1 = max(0, math.floor(min(x0, x1, x2))), min(Wd - 1, math.ceil(max(x0, x1, x2)))
        by0, by1 = max(0, math.floor(min(y0, y1, y2))), min(Ht - 1, math.ceil(max(y0, y1, y2)))
        if bx0 > bx1 or by0 > by1:
            continue
        gx, gy = np.meshgrid(np.arange(bx0, bx1 + 1) + 0.5, np.arange(by0, by1 + 1) + 0.5)
        w0 = ((x1 - gx) * (y2 - gy) - (x2 - gx) * (y1 - gy)) / area
        w1 = ((x2 - gx) * (y0 - gy) - (x0 - gx) * (y2 - gy)) / area
        w2 = 1 - w0 - w1
        inside = (w0 >= -1e-6) & (w1 >= -1e-6) & (w2 >= -1e-6)
        if not inside.any():
            continue
        d = w0 * dz[t, 0] + w1 * dz[t, 1] + w2 * dz[t, 2]
        sz, si = zbuf[by0:by1 + 1, bx0:bx1 + 1], idb[by0:by1 + 1, bx0:bx1 + 1]
        upd = inside & (d > sz)
        sz[upd] = d[upd]; si[upd] = I[t]
    # close hairline cracks between triangles
    for _ in range(2):
        for dy, dx in ((1, 0), (0, 1), (1, 1), (1, -1)):
            pi = np.roll(np.roll(idb, dy, 0), dx, 1); ni = np.roll(np.roll(idb, -dy, 0), -dx, 1)
            pz = np.roll(np.roll(zbuf, dy, 0), dx, 1); nz = np.roll(np.roll(zbuf, -dy, 0), -dx, 1)
            crack = (pi == ni) & (pi > 0) & (idb != pi) & (zbuf < np.minimum(pz, nz) - 0.3)
            idb[crack] = pi[crack]; zbuf[crack] = (pz[crack] + nz[crack]) / 2
    # edges: wherever the visible surface changes
    edge = np.zeros(idb.shape, dtype=bool)
    for dy, dx in ((0, 1), (1, 0)):
        ni = np.roll(np.roll(idb, -dy, 0), -dx, 1); nz = np.roll(np.roll(zbuf, -dy, 0), -dx, 1)
        edge |= (idb != ni) | ((idb == ni) & (idb > 0) & (np.abs(zbuf - nz) > 1.5))
    rf = line * ss / 2                 # pen radius in supersampled px
    r = int(math.ceil(rf))
    thick = np.zeros_like(edge)
    for oy in range(-r, r + 1):
        for ox in range(-r, r + 1):
            if ox * ox + oy * oy <= rf * rf:
                thick |= np.roll(np.roll(edge, oy, 0), ox, 1)
    alpha = ((idb > 0) | thick).astype(np.uint8) * 255
    lum = np.where(thick, 0, 255).astype(np.uint8)
    # world z of the visible surface: sy = u/2 - z, d = u + z  (u = x + y)
    gy = (np.arange(Ht)[:, None] + 0.5 - origin[1] * ss) / S
    gx = (np.arange(Wd)[None, :] + 0.5 - origin[0] * ss) / (S * C30)       # = x - y
    u = (gy + zbuf) / 1.5                                                   # = x + y
    wz = np.where(idb > 0, zbuf - u, np.nan)
    wx = np.where(idb > 0, (u + gx) / 2, np.nan)
    A = Image.fromarray(alpha, "L").resize(canvas, Image.LANCZOS)
    L = Image.fromarray(lum, "L").resize(canvas, Image.LANCZOS)
    layer = Image.merge("RGBA", (L, L, L, A))
    import warnings
    def shrink(v, fn):
        v = v.reshape(canvas[1], ss, canvas[0], ss)
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            return fn(fn(v, axis=3), axis=1)
    return layer, shrink(wz, np.nanmin), shrink(wx, np.nanmin)


# ------------------------------------------------------------------ parts
def omni_wheel(sc, c=(0, 0, 0), bore=3.2):
    """Single-row omni wheel centred at c (mid-width on the axle). Bush both sides.
    bore: hole radius, mm (step 2 uses a bigger one so the drawn + axle fits inside it)."""
    cx, cy, cz = c
    N, WID, R, R_CORE, BORE = 10, 14.0, 17.0, 13.6, bore
    RC, RMAX, REND, HALF = 17.1, 3.2, 2.3, 3.5
    x0 = cx - WID / 2
    o = (x0, cy, cz)
    XC = WID / 2
    SX0, SX1 = XC - RMAX - 0.6, XC + RMAX + 0.6
    SLOT = (HALF + 0.6) / RC
    th = [2 * math.pi * k / N + math.pi / N for k in range(N)]
    rev = sc.rev
    rev(o, X, Y, Z, [(0, R_CORE), (WID, R_CORE)], sc.nid("o_core"))
    rev(o, X, Y, Z, [(0, R), (SX0, R)], sc.nid("o_rim"))
    rev(o, X, Y, Z, [(SX1, R), (WID, R)], sc.nid("o_rim"))
    rev(o, X, Y, Z, [(SX0, R_CORE), (SX0, R)], sc.nid("o_w0"))
    rev(o, X, Y, Z, [(SX1, R_CORE), (SX1, R)], sc.nid("o_w1"))
    rev(o, X, Y, Z, [(0, 6.8), (0, R - 1.5)], sc.nid("o_back"))
    rev(o, X, Y, Z, [(0, R - 1.5), (0, R)], sc.nid("o_back_e"))
    rev(o, X, Y, Z, [(WID, 6.8), (WID, R - 1.5)], sc.nid("o_face"))
    rev(o, X, Y, Z, [(WID, R - 1.5), (WID, R)], sc.nid("o_face_e"))
    for k in range(N):
        ta = th[k] + SLOT
        tb = th[(k + 1) % N] - SLOT + (2 * math.pi if k == N - 1 else 0)
        rev(o, X, Y, Z, [(SX0, R), (SX1, R)], sc.nid("o_rim"), n=24, a0=ta, a1=tb)
        for t, tag in ((ta, "a"), (tb, "b")):
            cs, sn = math.cos(t), math.sin(t)
            p = lambda x, r: np.array((x0 + x, cy + r * cs, cz + r * sn))
            sc.quad(p(SX0, R_CORE), p(SX1, R_CORE), p(SX1, R), p(SX0, R), sc.nid(f"o_land{k}{tag}"))
    # bushes (both sides) and bore
    rev(o, X, Y, Z, [(-2.4, 6.8), (0, 6.8)], sc.nid("o_bushb"))
    rev(o, X, Y, Z, [(-2.4, BORE), (-2.4, 6.8)], sc.nid("o_bushb_f"))
    rev(o, X, Y, Z, [(WID, 6.8), (WID + 2.4, 6.8)], sc.nid("o_bush"))
    rev(o, X, Y, Z, [(WID + 2.4, BORE), (WID + 2.4, 6.8)], sc.nid("o_bush_f"))
    rev(o, X, Y, Z, [(-2.4, BORE), (WID + 2.4, BORE)], sc.nid("o_bore"))
    for k, t in enumerate(th):
        cs, sn = math.cos(t), math.sin(t)
        ro = (x0 + XC, cy + RC * cs, cz + RC * sn)
        ax, e2 = (0, -sn, cs), (0, cs, sn)
        prof = [(s, REND + (RMAX - REND) * (1 - (s / HALF) ** 2))
                for s in [-HALF + 2 * HALF * i / 16 for i in range(17)]]
        rev(ro, ax, X, e2, prof, sc.new_id(), n=48)
        rev(ro, ax, X, e2, [(-HALF, 0), (-HALF, REND)], sc.new_id(), n=48)
        rev(ro, ax, X, e2, [(HALF, 0), (HALF, REND)], sc.new_id(), n=48)


def cross_axle(sc, x0, x1, c=(0, 0), arm=3.0, t=1.5):
    """+ section axle (two 3 mm plies slotted together) from x0 to x1 along x, centred at (y, z) = c."""
    cy, cz = c
    for (hy, hz, tag) in ((arm, t, "h"), (t, arm, "v")):
        pts = [(cy - hy, cz - hz), (cy + hy, cz - hz), (cy + hy, cz + hz), (cy - hy, cz + hz)]
        for k in range(4):
            (ya, za), (yb, zb) = pts[k], pts[(k + 1) % 4]
            sc.quad((x0, ya, za), (x1, ya, za), (x1, yb, zb), (x0, yb, zb), sc.nid(f"ax_{tag}{k}"))
        sc.quad(*[(x1, y, z) for y, z in pts], sc.nid(f"ax_end_{tag}"))
        sc.quad(*[(x0, y, z) for y, z in pts], sc.nid(f"ax_end0_{tag}"))


def rounded_plate(sc, o, U, V, Nrm, u1, v0, v1, w0, w1, radii, tag, n=10):
    """Flat plate: rounded rectangle u 0..u1, v v0..v1 in the plane o + u*U + v*V, extruded along
    Nrm from w0 to w1. radii: corner radii for (u0v0, u1v0, u1v1, u0v1); 0 = square corner.
    Each straight side is its own face; a rounded corner is split between its two sides, so the
    line between them falls mid-arc (where the edge turns), as in the original drawings."""
    o, U, V, Nrm = map(np.asarray, (o, U, V, Nrm))
    corners = [(0.0, v0, (1, 1)), (u1, v0, (-1, 1)), (u1, v1, (-1, -1)), (0.0, v1, (1, -1))]
    side = [sc.nid(f"{tag}_s{k}") for k in range(4)]      # side k runs from corner k to corner k+1
    pts = []                                               # (u, v, id of the side leaving this point)
    for k, (cu, cv, (du, dv)) in enumerate(corners):
        r = radii[k]
        if r <= 0:
            pts.append((cu, cv, side[k]))
            continue
        mu, mv = cu + du * r, cv + dv * r                  # arc centre
        start = -math.pi + k * math.pi / 2                 # outline runs anticlockwise in (u, v)
        for i in range(n + 1):
            t = start + (math.pi / 2) * i / n
            pts.append((mu + r * math.cos(t), mv + r * math.sin(t), side[k - 1] if i < n / 2 else side[k]))
    P = lambda u, v, w: o + u * U + v * V + w * Nrm
    m = len(pts)
    for i in range(m):
        (ua, va, ida), (ub, vb, _) = pts[i], pts[(i + 1) % m]
        sc.quad(P(ua, va, w0), P(ub, vb, w0), P(ub, vb, w1), P(ua, va, w1), ida)
    cu_, cv_ = u1 / 2, (v0 + v1) / 2
    for w, cap in ((w0, sc.nid(f"{tag}_c0")), (w1, sc.nid(f"{tag}_c1"))):
        for i in range(m):
            (ua, va, _), (ub, vb, _) = pts[i], pts[(i + 1) % m]
            c = P(cu_, cv_, w)
            sc.tris.append((c, P(ua, va, w), P(ub, vb, w)))
            sc.ids.append(cap)


def ply_axle(sc, length, arm=4.2, t=1.5, r=1.8):
    """+ axle as laser cut: a full-width flat ply (rounded corners in its own plane) with a second ply
    slotted through it, drawn as its upper and lower halves so the flat ply stays one solid piece."""
    rounded_plate(sc, (0, 0, 0), X, Y, Z, length, -arm, arm, -t, t, (r, r, r, r), "axh")
    rounded_plate(sc, (0, 0, 0), X, Z, Y, length, t, arm, -t, t, (0, 0, r, r), "axv_up")
    rounded_plate(sc, (0, 0, 0), X, Z, Y, length, -arm, -t, -t, t, (r, r, 0, 0), "axv_dn")


def tt_wheel(sc, c=(0, 0, 0), facing=1):
    """TT wheel, 65 x 26 mm, centred at c. facing=+1: hub opening faces +x (towards viewer side)."""
    cx, cy, cz = c
    R, RS, WID, SH = 32.5, 31.0, 26.0, 1.8
    RIM, REC = 23.5, 4.5
    f = facing
    o = (cx - f * WID / 2, cy, cz)
    ax = (f, 0, 0)
    e1, e2 = (0, 1, 0), (0, 0, f)          # keep handedness consistent when flipped
    rev = sc.rev
    # tread band split into chevron strips: lines appear between alternating ids
    NT = 26
    def tread_id(k, p, half):
        return sc.nid(f"tt_tread{half}_{k % 2}")
    for half, (s0, s1, phase) in enumerate(((SH, WID / 2 - 0.5, 0.0), (WID / 2 + 0.5, WID - SH, math.pi / NT))):
        rev(o, ax, e1, e2, [(s0, R), (s1, R)], 0, n=NT * 4, a0=phase, a1=phase + 2 * math.pi,
            id_fn=lambda k, p, h=half: sc.nid(f"tt_tread{h}_{(k // 4) % 2}"))
    rev(o, ax, e1, e2, [(WID / 2 - 0.5, R - 0.8), (WID / 2 + 0.5, R - 0.8)], sc.nid("tt_groove"))
    rev(o, ax, e1, e2, [(WID / 2 - 0.5, R - 0.8), (WID / 2 - 0.5, R)], sc.nid("tt_gw0"))
    rev(o, ax, e1, e2, [(WID / 2 + 0.5, R - 0.8), (WID / 2 + 0.5, R)], sc.nid("tt_gw1"))
    # shoulders (rounded look) and sidewalls
    rev(o, ax, e1, e2, [(0, RS), (SH, R)], sc.nid("tt_sh0"))
    rev(o, ax, e1, e2, [(WID - SH, R), (WID, RS)], sc.nid("tt_sh1"))
    rev(o, ax, e1, e2, [(0, RIM), (0, RS)], sc.nid("tt_side0"))
    rev(o, ax, e1, e2, [(0.3, 0.0), (0.3, RIM)], sc.nid("tt_inner"))    # closed inner side of the hub
    rev(o, ax, e1, e2, [(WID, RIM), (WID, RS - 3.2)], sc.nid("tt_side1"))
    rev(o, ax, e1, e2, [(WID, RS - 3.2), (WID, RS)], sc.nid("tt_side1e"))
    # hub: recessed face with pockets, bore wall, centre boss with D hole
    rev(o, ax, e1, e2, [(WID - REC, RIM), (WID, RIM)], sc.nid("tt_rimwall"))
    rev(o, ax, e1, e2, [(WID - REC, 6.5), (WID - REC, RIM - 2.5)], sc.nid("tt_hub"))
    rev(o, ax, e1, e2, [(WID - REC, RIM - 2.5), (WID - REC, RIM)], sc.nid("tt_hub_e"))
    for k in range(6):
        a0 = 2 * math.pi * k / 6 + math.radians(8)
        rev(o, ax, e1, e2, [(WID - REC + 0.02, 10.5), (WID - REC + 0.02, 17.5)], sc.new_id(),
            n=10, a0=a0, a1=a0 + math.radians(40))
    rev(o, ax, e1, e2, [(WID - REC, 6.5), (WID - 0.5, 6.5)], sc.nid("tt_boss"))
    # TT shaft hole: a 5.8 mm circle with two flats 3.7 mm apart (the motor shaft's double-D shape)
    RB, FLAT, NB = 2.9, 1.85, 96
    O, AX, E1, E2 = map(np.asarray, (o, ax, e1, e2))
    def bore_pt(s, k):
        t = 2 * math.pi * k / NB
        r = min(RB, FLAT / max(abs(math.sin(t)), 1e-9))
        return O + s * AX + r * (math.cos(t) * E1 + math.sin(t) * E2)
    def boss_pt(s, k):
        t = 2 * math.pi * k / NB
        return O + s * AX + 6.5 * (math.cos(t) * E1 + math.sin(t) * E2)
    face, bore = sc.nid("tt_boss_f"), sc.nid("tt_bore")
    for k in range(NB):
        sc.quad(bore_pt(WID - 0.5, k), bore_pt(WID - 0.5, k + 1), boss_pt(WID - 0.5, k + 1), boss_pt(WID - 0.5, k), face)
        sc.quad(bore_pt(2.0, k), bore_pt(2.0, k + 1), bore_pt(WID - 0.5, k + 1), bore_pt(WID - 0.5, k), bore)
