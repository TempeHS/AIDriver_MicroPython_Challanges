"""Isometric line drawings of the TT wheel and the front omni wheel (assembly-guide style).

Usage: python3 wheels.py tt|omni out.svg
Axle along x (screen down-right) = same axis as the TT motor shaft.
"""
import math, os, sys

KIND = sys.argv[1]
C30, S30 = math.cos(math.radians(30)), math.sin(math.radians(30))
SCALE = float(os.environ.get("SCALE", 4.2))
STROKE = float(os.environ.get("STROKE", 1.4))
VIEW = (1, 1, 1)

out, allpts, defs = [], [], []
_clip = [None]

def proj(p):
    x, y, z = p
    return ((x - y) * C30 * SCALE, ((x + y) * S30 - z) * SCALE)

def depth(p):
    return sum(a * b for a, b in zip(p, VIEW))

def hull(pts):
    pts = sorted(set((round(a, 3), round(b, 3)) for a, b in pts))
    def cr(o, a, b): return (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cr(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cr(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]

def poly(pts2d, fill="#fff", closed=True, width=None):
    width = STROKE if width is None else width
    allpts.extend(pts2d)
    d = " ".join(f"{x:.2f},{y:.2f}" for x, y in pts2d)
    tag = "polygon" if closed else "polyline"
    clip = f' clip-path="url(#{_clip[0]})"' if _clip[0] else ""
    out.append(f'<{tag} points="{d}" fill="{fill if closed else "none"}" stroke="#000" '
               f'stroke-width="{width:.2f}" stroke-linejoin="round" stroke-linecap="round"{clip}/>')

def line3(pts3, width=None):
    poly([proj(p) for p in pts3], closed=False, width=width)

def circle3(xc, r, n=72, cy=0.0, cz=0.0):
    """circle in the y-z plane at x = xc."""
    return [(xc, cy + r * math.cos(2*math.pi*k/n), cz + r * math.sin(2*math.pi*k/n)) for k in range(n)]

def disc(x0, x1, r, n=72, edge_lines=False):
    """Cylinder along x from x0 to x1 (x1 nearer the viewer): silhouette + front face."""
    A, B = circle3(x0, r, n), circle3(x1, r, n)
    poly(hull([proj(p) for p in A + B]))
    poly([proj(p) for p in B])

def begin_clip(pts2d):
    cid = f"c{len(defs)}"
    d = " ".join(f"{x:.2f},{y:.2f}" for x, y in pts2d)
    defs.append(f'<clipPath id="{cid}"><polygon points="{d}"/></clipPath>')
    _clip[0] = cid

def end_clip():
    _clip[0] = None

def visible_theta(t, margin=0.0):
    # outward normal (0, cos t, sin t) faces the viewer when cos t + sin t > 0
    return math.cos(t) + math.sin(t) > margin

def d_hole(xc, r=2.7, flat=1.85, n=36, rot=0.0):
    pts = []
    for k in range(n):
        t = 2 * math.pi * k / n
        u, v = r * math.cos(t), r * math.sin(t)
        u = max(-flat, min(flat, u))
        c, s = math.cos(rot), math.sin(rot)
        pts.append(proj((xc, u * c - v * s, u * s + v * c)))
    poly(pts, width=STROKE * 0.9)

# ---------------------------------------------------------------- TT wheel
def tt_wheel():
    R, RS, WID, SH = 32.5, 31.0, 26.0, 1.6     # tyre radius, shoulder radius, width, shoulder width
    RIM, REC = 23.5, 4.5                       # hub opening radius, hub recess depth
    # back shoulder, tread band, front shoulder
    disc(0, SH, RS)
    disc(SH, WID - SH, R)
    # tread: chevron grooves + centre groove on the visible half of the band
    mid = WID / 2
    for k in range(40):
        t = 2 * math.pi * k / 40
        for (xa, xb, da, db) in ((SH + 0.8, mid - 1.2, 0.0, 0.07), (WID - SH - 0.8, mid + 1.2, 0.0, 0.07)):
            ta, tb = t + da, t + db
            if visible_theta(ta, 0.15) and visible_theta(tb, 0.15):
                line3([(xa, R*math.cos(ta), R*math.sin(ta)), (xb, R*math.cos(tb), R*math.sin(tb))], STROKE*0.8)
    for xg in (mid - 0.6, mid + 0.6):
        arc = [(xg, R*math.cos(t), R*math.sin(t)) for t in
               [math.radians(a) for a in range(-40, 131, 3)]]
        line3(arc, STROKE * 0.6)
    disc(WID - SH, WID, RS)
    face = WID
    # sidewall bead line
    poly([proj(p) for p in circle3(face, RS - 3.2)], fill="none", width=STROKE * 0.6)
    # hub opening and recessed hub face (clipped to the opening)
    opening = [proj(p) for p in circle3(face, RIM)]
    poly(opening)
    begin_clip(opening)
    hub = face - REC
    poly([proj(p) for p in circle3(hub, RIM)])                 # hub face disc (shows bore wall as a crescent)
    poly([proj(p) for p in circle3(hub, RIM - 2.5)], fill="none", width=STROKE * 0.7)   # rim step
    # six lightening pockets in the hub
    for k in range(6):
        t0 = 2 * math.pi * k / 6 + math.radians(8)
        pts = []
        for a in range(0, 41, 4):
            t = t0 + math.radians(a)
            pts.append(proj((hub, 17.5 * math.cos(t), 17.5 * math.sin(t))))
        for a in range(40, -1, -4):
            t = t0 + math.radians(a)
            pts.append(proj((hub, 10.5 * math.cos(t), 10.5 * math.sin(t))))
        poly(pts, width=STROKE * 0.8)
    end_clip()
    # central boss with the double-D shaft hole
    disc(hub, face - 0.5, 6.5)
    d_hole(face - 0.5, rot=math.radians(90))

# ---------------------------------------------------------------- omni wheel
def roller_points(xc, theta, rc=14.6, half_len=4.6, rmax=3.9, rend=2.6, nl=9, nc=16):
    """Barrel roller whose axis is tangent to the wheel at angle theta, in the plane x = xc."""
    cy, cz = rc * math.cos(theta), rc * math.sin(theta)
    ty, tz = -math.sin(theta), math.cos(theta)          # tangent (roller axis)
    ny, nz = math.cos(theta), math.sin(theta)           # radial
    pts = []
    for i in range(nl):
        s = -half_len + 2 * half_len * i / (nl - 1)
        r = rend + (rmax - rend) * (1 - (s / half_len) ** 2)
        for j in range(nc):
            a = 2 * math.pi * j / nc
            # cross-section circle spans the x axis and the radial direction
            dx, dr = r * math.cos(a), r * math.sin(a)
            pts.append((xc + dx, cy + s * ty + dr * ny, cz + s * tz + dr * nz))
    return pts

def roller(xc, theta):
    pts = roller_points(xc, theta)
    poly(hull([proj(p) for p in pts]))
    # end faces of the roller (small discs) where they face the viewer
    rc, half = 14.6, 4.6
    cy, cz = rc * math.cos(theta), rc * math.sin(theta)
    ty, tz = -math.sin(theta), math.cos(theta)
    ny, nz = math.cos(theta), math.sin(theta)
    for sgn in (-1, 1):
        if sgn * (ty + tz) > 0:      # end normal faces viewer
            c = (xc, cy + sgn * half * ty, cz + sgn * half * tz)
            pin = [(c[0] + 1.0 * math.cos(2*math.pi*j/16), c[1] + 1.0 * math.sin(2*math.pi*j/16) * ny,
                    c[2] + 1.0 * math.sin(2*math.pi*j/16) * nz) for j in range(16)]
            poly([proj(p) for p in pin], width=STROKE * 0.8)

def plate(x0, x1, r_in, r_out, n_arms, phase, n=96):
    """Hub side plate: a disc with arms that reach out between the rollers."""
    prof = []
    for k in range(n):
        t = 2 * math.pi * k / n
        a = (t - phase) * n_arms / (2 * math.pi)
        frac = abs(a - round(a))                     # 0 at arm centre, 0.5 between arms
        r = r_out if frac < 0.2 else r_in
        prof.append((r * math.cos(t), r * math.sin(t)))
    A = [(x0, u, v) for u, v in prof]
    B = [(x1, u, v) for u, v in prof]
    poly([proj(p) for p in A])                       # back outline
    corners = []
    for i in range(n):
        j = (i + 1) % n
        (u0, v0), (u1, v1) = prof[i], prof[j]
        nu, nv = (v1 - v0), -(u1 - u0)
        if nu * (u0 + u1) + nv * (v0 + v1) < 0:
            nu, nv = -nu, -nv
        if nu + nv > 0:                              # side strip faces the viewer: fill, no outline
            q = [proj(p) for p in (A[i], A[j], B[j], B[i])]
            allpts.extend(q)
            d = " ".join(f"{x:.2f},{y:.2f}" for x, y in q)
            out.append(f'<polygon points="{d}" fill="#fff" stroke="#fff" stroke-width="0.6"/>')
        r0, r1 = math.hypot(u0, v0), math.hypot(u1, v1)
        if abs(r0 - r1) > 1e-6:
            corners.append(i if r0 > r1 else j)      # arm corner on the outer radius
    for i in set(corners):
        line3([A[i], B[i]], STROKE * 0.9)
    poly([proj(p) for p in B])

def omni_wheel():
    """Single-row omni wheel: solid disc, rollers sit in slots cut into the rim, raised centre bush."""
    N = 10                       # rollers
    WID = 14.0                   # disc width (x)
    R = 17.0                     # disc radius
    RC, RMAX, REND = 16.6, 3.1, 2.3
    HALF = 3.7                   # roller half-length
    XC = WID / 2
    SX0, SX1 = XC - RMAX - 0.5, XC + RMAX + 0.5           # slot width across the rim
    slot_half = (HALF + 0.5) / R                          # slot half-angle
    thetas = [2 * math.pi * k / N + math.pi / N for k in range(N)]

    def roller_at(t):
        pts = roller_points(XC, t, rc=RC, half_len=HALF, rmax=RMAX, rend=REND)
        poly(hull([proj(p) for p in pts]))

    def slot(t):
        """outline of the rim slot around a roller (visible part of the rim only)."""
        ta, tb = t - slot_half, t + slot_half
        arc = lambda x: [(x, R * math.cos(ta + (tb - ta) * i / 8), R * math.sin(ta + (tb - ta) * i / 8)) for i in range(9)]
        loop = arc(SX0) + list(reversed(arc(SX1)))
        poly([proj(p) for p in loop], width=STROKE * 0.8)

    far = sorted([t for t in thetas if not visible_theta(t)], key=lambda t: math.cos(t) + math.sin(t))
    near = sorted([t for t in thetas if visible_theta(t)], key=lambda t: math.cos(t) + math.sin(t))
    for t in far:
        roller_at(t)                      # only the bits poking past the disc will survive
    disc(0.0, WID, R)
    for t in near:
        slot(t)
        roller_at(t)
    poly([proj(p) for p in circle3(WID, R)])     # front face hides the rollers' inner halves
    poly([proj(p) for p in circle3(WID, R - 1.6)], fill="none", width=STROKE * 0.5)   # face chamfer
    # centre bush: raised white sleeve with the axle hole
    disc(WID, WID + 2.6, 6.8)
    bore = [proj(p) for p in circle3(WID + 2.6, 3.2, 48)]
    poly(bore, width=STROKE * 0.9)
    begin_clip(bore)
    poly([proj(p) for p in circle3(WID - 0.5, 3.2, 48)], width=STROKE * 0.8)   # depth crescent
    end_clip()

tt_wheel() if KIND == "tt" else omni_wheel()

pad = 12
xs_ = [p[0] for p in allpts]; ys_ = [p[1] for p in allpts]
minx, miny = min(xs_) - pad, min(ys_) - pad
w, h = max(xs_) - minx + pad, max(ys_) - miny + pad
open(sys.argv[2], "w").write(
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{minx:.1f} {miny:.1f} {w:.1f} {h:.1f}" '
    f'width="{w:.0f}" height="{h:.0f}">\n<defs>{"".join(defs)}</defs>\n' + "\n".join(out) + "\n</svg>\n")
