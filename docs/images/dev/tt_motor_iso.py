"""Isometric line drawing of a TT DC gear motor (assembly-guide style).

Usage: python3 tt_motor_iso.py front|rear out.svg [inv]

Local motor coords: x = shaft axis, y = body length (gearbox 0..L, can at y<0), z = up.
front: shaft end towards viewer.  rear: rotated 180 deg about vertical, motor end towards viewer.
Screen isometric: x' down-right, y' down-left, z up (same as the bracket drawings).
"""
import math, sys

MODE = sys.argv[1]
INV = len(sys.argv) > 3 and sys.argv[3] == 'inv'   # motor rolled 180 deg about its long axis
C30, S30 = math.cos(math.radians(30)), math.sin(math.radians(30))
import os
SCALE = float(os.environ.get('SCALE', 4.2))
STROKE = float(os.environ.get('STROKE', 1.4))
OFFSET = tuple(float(v) for v in os.environ.get('OFFSET', '0,0,0').split(','))   # world placement (mm)
CANVAS = os.environ.get('CANVAS')    # 'w,h' -> fixed canvas, world origin at ORIGIN px
LAYER = os.environ.get('LAYER', 'all')   # all | back | front (front = the shaft nearest the viewer)
SUPPRESS = LAYER == 'front'
ORIGIN = tuple(float(v) for v in os.environ.get('ORIGIN', '0,0').split(','))
W, L, H = 22.5, 37.0, 18.8
ZC = H / 2
CAN_END = -26.5
VIEW = (1, 1, 1) if MODE == "front" else (-1, -1, 1)   # view direction in local coords
if INV:
    VIEW = (-VIEW[0], VIEW[1], -VIEW[2])

def inv(p):
    return (W - p[0], p[1], H - p[2]) if INV else p

def xf(p):
    x, y, z = inv(p)
    return (x, y, z) if MODE == "front" else (W - x, -y, z)

def proj(p):
    x, y, z = xf(p)
    x, y, z = x + OFFSET[0], y + OFFSET[1], z + OFFSET[2]
    return ((x - y) * C30 * SCALE, ((x + y) * S30 - z) * SCALE)

def depth(p):
    return sum(a * b for a, b in zip(p, VIEW))

def hull(pts):
    pts = sorted(set((round(a, 3), round(b, 3)) for a, b in pts))
    def cross(o, a, b):
        return (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]

out, allpts = [], []

def poly(pts2d, fill="#fff", closed=True, width=STROKE):
    if SUPPRESS:
        return
    allpts.extend(pts2d)
    d = " ".join(f"{x:.2f},{y:.2f}" for x, y in pts2d)
    tag = "polygon" if closed else "polyline"
    out.append(f'<{tag} points="{d}" fill="{fill if closed else "none"}" stroke="#000" '
               f'stroke-width="{width}" stroke-linejoin="round" stroke-linecap="round"/>')

def line(a, b, width=STROKE):
    poly([proj(a), proj(b)], closed=False, width=width)

def to3d(axis, u, v, w):
    return {"x": (w, u, v), "y": (u, w, v), "z": (u, v, w)}[axis]

def prism(profile, axis, w0, w1, sharp=None):
    n = len(profile)
    sharp = set(range(n)) if sharp is None else sharp
    A = [to3d(axis, u, v, w0) for u, v in profile]
    B = [to3d(axis, u, v, w1) for u, v in profile]
    poly(hull([proj(p) for p in A + B]))
    ai = "xyz".index(axis)
    others = [k for k in range(3) if k != ai]
    near = B if (w1 > w0) == (VIEW[ai] > 0) else A
    cx = sum(u for u, _ in profile) / n
    cy = sum(v for _, v in profile) / n
    vis = []
    for i in range(n):
        (u0, v0), (u1, v1) = profile[i], profile[(i + 1) % n]
        nu, nv = (v1 - v0), -(u1 - u0)
        if nu * ((u0+u1)/2 - cx) + nv * ((v0+v1)/2 - cy) < 0:
            nu, nv = -nu, -nv
        vis.append(nu * VIEW[others[0]] + nv * VIEW[others[1]] > 1e-9)
    for i in sharp:
        if vis[i] or vis[i - 1]:
            line(A[i], B[i])
    if VIEW[ai] != 0:
        poly([proj(p) for p in near])
    return vis

def circle_profile(cu, cv, r, n=48, clip_u=None, clip_v=None):
    res = []
    for k in range(n):
        t = 2 * math.pi * k / n
        u, v = cu + r * math.cos(t), cv + r * math.sin(t)
        if clip_u is not None: u = max(cu - clip_u, min(cu + clip_u, u))
        if clip_v is not None: v = max(cv - clip_v, min(cv + clip_v, v))
        if not res or abs(u - res[-1][0]) > 1e-6 or abs(v - res[-1][1]) > 1e-6:
            res.append((u, v))
    final = []
    for i in range(len(res)):
        a, b, c = res[i-1], res[i], res[(i+1) % len(res)]
        if abs((b[0]-a[0])*(c[1]-b[1]) - (b[1]-a[1])*(c[0]-b[0])) > 1e-6:
            final.append(b)
    sharp = {i for i, (u, v) in enumerate(final)
             if (clip_u is not None and abs(abs(u-cu) - clip_u) < 1e-6)
             or (clip_v is not None and abs(abs(v-cv) - clip_v) < 1e-6)}
    return final, sharp

def rounded_rect(u0, v0, u1, v1, r, n=8, corners=(1, 1, 1, 1)):
    pts, sharp = [], set()
    spec = [((u0+r, v0+r), 180, corners[0], (u0, v0)), ((u1-r, v0+r), 270, corners[1], (u1, v0)),
            ((u1-r, v1-r), 0, corners[2], (u1, v1)), ((u0+r, v1-r), 90, corners[3], (u0, v1))]
    for (cu, cv), a0, rounded, corner in spec:
        if rounded:
            for k in range(n + 1):
                t = math.radians(a0 + 90 * k / n)
                pts.append((cu + r * math.cos(t), cv + r * math.sin(t)))
        else:
            sharp.add(len(pts)); pts.append(corner)
    return pts, sharp

def ellipse_on(axis, w, cu, cv, r, n=40):
    poly([proj(to3d(axis, cu + r*math.cos(2*math.pi*k/n), cv + r*math.sin(2*math.pi*k/n), w))
          for k in range(n)], width=STROKE * 0.9)

def bezier(p0, p1, p2, p3, n=40):
    pts = []
    for k in range(n + 1):
        t = k / n; s = 1 - t
        pts.append(tuple(s**3*a + 3*s*s*t*b + 3*s*t*t*c + t**3*d for a, b, c, d in zip(p0, p1, p2, p3)))
    return pts

def wire(pts3, r=0.85, tip=True, fill="#fff"):
    """Insulated wire as an outlined tube, with a stripped copper tip."""
    if SUPPRESS:
        return
    pts = [proj(p) for p in pts3]
    allpts.extend(pts)
    d = "M" + " L".join(f"{x:.2f},{y:.2f}" for x, y in pts)
    wpx = 2 * r * SCALE
    out.append(f'<path d="{d}" fill="none" stroke="#000" stroke-width="{wpx + 2*STROKE:.2f}" stroke-linecap="butt" stroke-linejoin="round"/>')
    out.append(f'<path d="{d}" fill="none" stroke="{fill}" stroke-width="{wpx:.2f}" stroke-linecap="butt" stroke-linejoin="round"/>')
    if not tip:
        return
    # butt end cap line + stripped strands
    (x0, y0), (x1, y1) = pts[-2], pts[-1]
    dx, dy = x1 - x0, y1 - y0; m = math.hypot(dx, dy); dx, dy = dx/m, dy/m
    nx, ny = -dy * (wpx/2 + STROKE/2), dx * (wpx/2 + STROKE/2)
    poly([(x1+nx, y1+ny), (x1-nx, y1-ny)], closed=False)
    for off in (-0.25, 0.25):
        poly([(x1 + off*nx, y1 + off*ny), (x1 + off*nx + dx*2.4*SCALE, y1 + off*ny + dy*2.4*SCALE)], closed=False, width=1.0)

# ---------------- parts ----------------
YS = L - 11.0
XFACE = W if VIEW[0] > 0 else 0.0       # the visible broad side of the gearbox

def shaft_side(sign):
    x0 = W if sign > 0 else 0.0
    boss, _ = circle_profile(YS, ZC, 4.2)
    shaft, sh = circle_profile(YS, ZC, 2.7, clip_u=1.85)
    prism(boss, "x", x0, x0 + sign * 1.6, set())
    prism(shaft, "x", x0 + sign * 1.6, x0 + sign * 10.5, sh)

def gearbox():
    gb, gb_sh = rounded_rect(0, 0, L, H, 4.0, corners=(0, 1, 1, 0))
    vis = prism(gb, "x", 0, W, gb_sh)
    xs = W * 0.42
    seam = [to3d("x", u, v, xs) for u, v in gb]
    for i in range(len(gb)):
        if vis[i]:
            line(seam[i], seam[(i + 1) % len(gb)], width=STROKE * 0.7)
    for zc in (3.6, H - 3.6):
        ellipse_on("x", XFACE, 6.0, zc, 1.6)

def pin():
    p, _ = circle_profile(15.5, ZC, 1.6, n=32)
    prism(p, "x", W, W + 2.0, set())

def tab():
    t, sh = rounded_rect(L - 2, ZC - 3.2, L + 6.0, ZC + 3.2, 3.2, corners=(0, 1, 1, 0))
    prism(t, "x", W/2 - 1.4, W/2 + 1.4, sh)
    ellipse_on("x", W/2 + (1.4 if VIEW[0] > 0 else -1.4), L + 2.8, ZC, 1.4)

def can():
    c, sh = circle_profile(W/2, ZC, 10.0, clip_v=7.6)
    b, bsh = circle_profile(W/2, ZC, 10.3, clip_v=7.9)
    bb, _ = circle_profile(W/2, ZC, 3.0)
    body   = lambda: prism(c, "y", CAN_END, 0.0, sh)
    collar = lambda: prism(b, "y", -3.0, 0.0, bsh)                 # collar at gearbox
    cap    = lambda: prism(b, "y", CAN_END, CAN_END + 4.0, bsh)    # plastic end cap
    boss   = lambda: prism(bb, "y", CAN_END - 1.6, CAN_END, set()) # rear bearing boss
    order = [boss, cap, body, collar] if VIEW[1] > 0 else [collar, body, cap, boss]
    for f in order:
        f()

LEAD = float(os.environ.get('LEAD', 22))   # how far the leads reach sideways (mm)
TS = int(os.environ.get('TS', -1))  # both tags on this side of the end cap (local x)
TAG_Z = (ZC - 3.8, ZC + 3.8)       # lower, upper (local z)
# lead colours per tag: the red lead is on the lower tag (local z), so the inverted (left) motor
# shows red on top and the upright (right) motor red underneath, as on the real part
LEAD_COL = ("#d8312b", "#26282b")
TERM_R0, TERM_R1 = 9.4, 13.6
X_TAG = W/2 + TS * (TERM_R1 - 1.7)
DOWN = 1 if INV else -1             # world "down" expressed in local z

def tag(z0):
    a, b = W/2 + TS*TERM_R0, W/2 + TS*TERM_R1
    u0, u1 = min(a, b), max(a, b)
    corners = (0, 1, 1, 0) if TS > 0 else (1, 0, 0, 1)
    t, sh = rounded_rect(u0, z0 - 1.6, u1, z0 + 1.6, 1.6, corners=corners)
    prism(t, "y", CAN_END + 2.0, CAN_END + 1.3, sh)
    ellipse_on("y", CAN_END + (2.0 if VIEW[1] > 0 else 1.3), X_TAG, z0, 0.7, n=24)

def lead_pts(z0, i):
    """Part A: straight out of the tag past the end cap. Part B: drape outwards and down."""
    a = [(X_TAG, CAN_END + 1.3, z0), (X_TAG, CAN_END - 1.0, z0)]
    # same shape for both, offset only in height, running out sideways with a soft droop
    if INV and MODE != "rear":
        b = bezier(a[-1], (X_TAG, CAN_END - 5, z0), (X_TAG + TS*7, CAN_END - 8, z0 + DOWN*1),
                   (X_TAG + TS*17, CAN_END - 11, z0 + DOWN*7))
    else:
        b = bezier(a[-1], (X_TAG, CAN_END - 2.5, z0), (X_TAG + TS*8, CAN_END - 3, z0),
                   (X_TAG + TS*LEAD, CAN_END - 3, z0 + DOWN*5*LEAD/22))
    return a, b

def leads(split=False):
    order = sorted(range(2), key=lambda i: depth((0, 0, TAG_Z[i])))   # far first
    if split:   # tags on the hidden side: the bit beside the can goes behind it
        return [lambda i=i: wire(lead_pts(TAG_Z[i], i)[0], tip=False, fill=LEAD_COL[i]) for i in order], \
               [lambda i=i: wire(lead_pts(TAG_Z[i], i)[1], fill=LEAD_COL[i]) for i in order]
    return [lambda i=i: wire(sum(lead_pts(TAG_Z[i], i), []), fill=LEAD_COL[i]) for i in order]

def tags():
    for z0 in sorted(TAG_Z, key=lambda z: depth((0, 0, z))):
        tag(z0)

# ---------------- draw order (far to near) ----------------
def front_shaft(sign):
    global SUPPRESS
    old = SUPPRESS
    SUPPRESS = LAYER == 'back'
    shaft_side(sign)
    SUPPRESS = old

if MODE == "front" and INV:
    shaft_side(+1); can()
    for f in leads(): f()
    tags(); gearbox(); tab(); front_shaft(-1)
elif MODE == "front":
    for f in leads(): f()
    tags(); can(); shaft_side(-1); gearbox(); pin(); tab(); front_shaft(+1)
else:
    if INV:
        shaft_side(-1); tab(); gearbox(); pin(); shaft_side(+1)
    else:
        shaft_side(+1); tab(); gearbox(); shaft_side(-1)
    if TS * VIEW[0] > 0:            # tags on the side facing the viewer
        can(); tags()
        for f in leads(): f()
    else:                           # tags on the hidden side: wire root goes behind the can
        behind, front = leads(split=True)
        tags()
        for f in behind: f()
        can()
        for f in front: f()

if CANVAS:
    cw, ch = (float(v) for v in CANVAS.split(','))
    minx, miny, w, h = -ORIGIN[0], -ORIGIN[1], cw, ch
else:
    pad = 12
    xs_ = [p[0] for p in allpts]; ys_ = [p[1] for p in allpts]
    minx, miny = min(xs_) - pad, min(ys_) - pad
    w, h = max(xs_) - minx + pad, max(ys_) - miny + pad
open(sys.argv[2], "w").write(
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{minx:.2f} {miny:.2f} {w:.2f} {h:.2f}" '
    f'width="{w:.0f}" height="{h:.0f}">\n' + "\n".join(out) + "\n</svg>\n")
