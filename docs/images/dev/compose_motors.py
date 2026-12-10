"""Composite TT motors into both panels of step_4.png -> dev/step_4_motors.png (source/step_4.png is untouched).

Both panels show each motor with its can end towards the front of the robot and both sets of wires
pointing to the middle; the left motor is the inverted one. Needs cairosvg. Usage:
    python3 compose_motors.py [step_4.png] [out.png]
"""
import io, os, subprocess, sys, math
import cairosvg
from PIL import Image, ImageDraw, ImageFilter, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "source", "step_4.png")
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "step_4_motors.png")
S = 2.0                                   # px per mm (bracket walls hug the 22.5 mm motor)
# STROKE 0.7 gives ~1.1 px of ink per line, matching the original drawings
C30, S30 = math.cos(math.radians(30)), math.sin(math.radians(30))
CX, CY, WALL, PLATE = 29.45, 22.9, 3.4, 3.3   # bracket box (mm): across, deep, wall, base plate
W, H = 22.5, 18.8
X_IN = WALL + (CX - 2 * WALL - W) / 2         # motor x' inside bracket
Y_GB = -21.5                                   # gearbox motor-end; shaft clears the open end

base = Image.open(SRC).convert("RGBA")
# top panel caption: fix_step4a.py redraws it at the top of the panel, clear of the motors
CAPTION = (36, 450, 312, 500)
base.paste((255, 255, 255, 255), CAPTION)
SIZE = f"{base.width},{base.height}"

def P(o, p):
    x, y, z = p
    return (o[0] + (x - y) * C30 * S, o[1] + ((x + y) * S30 - z) * S)

def motor(origin, inverted, z0, layer, mode="front", y0=Y_GB, ts=-1, lead=22):
    svg = os.path.join(HERE, "_m.svg")
    env = dict(os.environ, SCALE=str(S), STROKE="0.7", CANVAS=SIZE, LAYER=layer,
               ORIGIN=f"{origin[0]},{origin[1]}", OFFSET=f"{X_IN},{y0},{z0}", TS=str(ts), LEAD=str(lead))
    cmd = [sys.executable, os.path.join(HERE, "tt_motor_iso.py"), mode, svg] + (["inv"] if inverted else [])
    subprocess.run(cmd, env=env, check=True)
    return Image.open(io.BytesIO(cairosvg.svg2png(url=svg, output_width=base.width,
                                                  output_height=base.height))).convert("RGBA")

def poly_mask(*polys):
    m = Image.new("L", base.size, 0)
    d = ImageDraw.Draw(m)
    for pts, fill in polys:
        d.polygon(pts, fill=fill)
    return m

def slab(o, x0, x1, y0, y1, z0, z1):
    """Screen silhouette of a box (convex hexagon)."""
    pts = [P(o, (x, y, z)) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    # convex hull
    pts = sorted(set(pts))
    def cr(a, b, c): return (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cr(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cr(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]

def flood_mask(seeds):
    """Faces of the original drawing found by flood-filling from seed points (lines stop the fill)."""
    rgb = base.convert("RGB")
    px = rgb.load()
    bw = Image.new("L", base.size, 0); b = bw.load()
    for y in range(base.height):
        for x in range(base.width):
            r, g, bl = px[x, y]
            b[x, y] = 255 if min(r, g, bl) > 235 else 0   # any ink (incl. red guides) stops the fill
    m = Image.new("L", base.size, 0)
    for sx, sy in seeds:
        tmp = bw.copy()
        ImageDraw.floodfill(tmp, (sx, sy), 128)
        filled = tmp.point(lambda v: 255 if v == 128 else 0)
        area = filled.histogram()[255]
        print(f"  seed {sx},{sy}: {area} px")
        m = ImageChops.lighter(m, filled)
    return m

def grow(m, n=1):
    for _ in range(n):
        m = m.filter(ImageFilter.MaxFilter(3))
    return m

out = base.copy()

# ---------- bottom panel: chassis flipped, bracket base plate on top, motors hang under it ----------
CZ_B = 26.0
BL, BR = (209.4, 707.9), (349.9, 788.8)          # near/outer/board corner of each bracket
zb = CZ_B - PLATE - H
fronts = []
for o, inv in ((BL, True), (BR, False)):
    # motor end towards the viewer, gearbox inside the bracket, tags on the inner side
    out.alpha_composite(motor(o, inv, zb, "all", mode="rear", y0=-2.5, ts=+1))
mask_b = Image.new("L", base.size, 0)
for o in (BL, BR):
    hexagon = slab(o, 0, CX, -CY, 0, 0, CZ_B)
    opening = [P(o, p) for p in [(0, 0, 0), (CX - WALL, 0, 0), (CX - WALL, 0, CZ_B - PLATE), (0, 0, CZ_B - PLATE)]]
    mask_b = ImageChops.lighter(mask_b, grow(poly_mask((hexagon, 255), (opening, 0))))

# ---------- top panel: chassis upright, U brackets open on top, motors sit on the base plate ----------
CZ_T = 27.3
TR = (346.0, 475.0)
TL = (TR[0] - (BR[0] - BL[0]), TR[1] - (BR[1] - BL[1]))
zt = PLATE
for o, inv in ((TL, True), (TR, False)):
    # same orientation as the bottom panel: can end towards the front of the robot, short leads
    # so the right motor's wires stay clear of the caption
    out.alpha_composite(motor(o, inv, zt, "back", mode="rear", y0=-2.5, ts=+1, lead=12))
    fronts.append(motor(o, inv, zt, "front", mode="rear", y0=-2.5, ts=+1, lead=12))
bar = [(391.4, 442.1), (396.4, 436.0), (444.3, 412.6), (448.9, 416.9), (448.9, 435.7), (397.1, 446.4)]
mask_t = poly_mask((slab(TR, CX - WALL, CX, -CY, 0, 0, CZ_T), 255), (bar, 255),
                   (slab(TL, CX - WALL, CX, -CY, 0, 0, CZ_T), 255))
print("flood fills (chassis + bridge plate, top panel):")
mask_t = ImageChops.lighter(grow(mask_t), grow(flood_mask(SEEDS_T := [
    (300, 390),   # bridge plate top face
    (313, 423),   # bridge plate front edge
    (300, 330),   # chassis top face
    (250, 362),   # chassis edge band
]), 2))

# keep anything outside the top-panel frame region untouched by this mask
out.paste(base, (0, 0), ImageChops.lighter(mask_b, mask_t))
for f in fronts:
    out.alpha_composite(f)

# pink callouts and red guide lines back on top
px = base.load()
keep = Image.new("L", base.size, 0); kp = keep.load()
for y in range(base.height):
    for x in range(base.width):
        r, g, b, a = px[x, y]
        if r > 150 and g < 160 and (r - g) > 50:
            kp[x, y] = 255
out.paste(base, (0, 0), keep)
out.save(DST)
