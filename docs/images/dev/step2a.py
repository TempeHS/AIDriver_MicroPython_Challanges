"""Step 2 (first part): slide the omni wheel onto the middle of the axle.

Laid out like step_1.png: parts + red push arrow, big black arrow, result.
The axle is the original assembled-axle drawing cut from step_1.png; only the wheel is rendered.
Writes docs/images/step_2_omni_axle.png.
"""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageChops
import render3d as r, compose_lib as L

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.dirname(HERE)
step1 = Image.open(os.path.join(HERE, "source", "step_1.png")).convert("RGBA")
step2 = Image.open(os.path.join(HERE, "source", "step_2.png")).convert("RGBA")

S = 2.2                     # px per mm (matches the step 1 axle: ~95 px long = ~43 mm)
RED = (255, 90, 90, 255)
C30, S30 = r.C30, r.S30

def P(o, p):
    x, y, z = p
    return (o[0] + (x - y) * C30 * S, o[1] + ((x + y) * S30 - z) * S)

# ---------------------------------------------------------------- the axle, cut from step 1
BOX = (370, 130, 462, 198)
axle = step1.crop(BOX)
ink = Image.fromarray(((np.asarray(axle.convert("L")) < 200) * 255).astype(np.uint8), "L")
sil = L.fill_holes(ink)                                  # outline + white faces
axle.putalpha(sil)
ys, xs = np.nonzero(np.asarray(sil) > 127)
u = xs * C30 + ys * S30                                  # along the axle (screen x' direction)
n = -xs * S30 + ys * C30                                 # across it
END_INSET = 3.0 * S * 0.5                                # end faces lean back by half the arm width
t0, t1 = u.min() + END_INSET, u.max() - END_INSET
nm = (n.min() + n.max()) / 2
def axis_px(t):                                          # crop pixel on the axle centre line
    return (t * C30 - nm * S30, t * S30 + nm * C30)
AXLE = (t1 - t0) / S                                     # axle length, mm
A0 = axis_px(t0)                                         # far (up-left) end of the axle

def paste_axle(img, origin, mask=None):
    """Place the axle so its far end sits at world x = 0 for this origin."""
    off = (round(origin[0] - A0[0]), round(origin[1] - A0[1]))
    part = axle.copy()
    if mask is not None:
        m = mask.crop((off[0], off[1], off[0] + axle.width, off[1] + axle.height))
        part.putalpha(ImageChops.multiply(axle.getchannel("A"), m))
    img.alpha_composite(part, off)

def wheel(img, origin, x_centre):
    sc = r.Scene()
    r.omni_wheel(sc, (x_centre, 0, 0))
    lay, _, _ = r.render(sc, S, origin, img.size, line=r.LINE)
    img.alpha_composite(lay)

# ---------------------------------------------------------------- frame: step 1's, with step 2's badge
out = step1.copy()
d = ImageDraw.Draw(out)
arrow = step1.crop((258, 142, 333, 189))
d.rectangle((15, 17, 524, 312), fill="white")
disc = Image.new("L", (64, 64), 0)
ImageDraw.Draw(disc).ellipse((1, 1, 61, 61), fill=255)
out.paste(step2.crop((0, 0, 64, 64)), (0, 0), disc)
out.paste(arrow, (258, 142))

# left: wheel lined up beyond the axle's end (the axle is nearer the viewer, so it goes on top)
OL = (152.0, 166.0)
wheel(out, OL, -33.0)
paste_axle(out, OL)

# right: wheel in the middle of the axle; the axle shows in front of the wheel only past its front bush
OR = (370.0, 145.0)
paste_axle(out, OR)
wheel(out, OR, AXLE / 2)
corners = [P(OR, (x, y, z)) for x in (AXLE / 2 + 9.4, AXLE + 4) for y in (-7, 7) for z in (-7, 7)]
import caster
front_mask = L.polygon_mask(out.size, caster._hull(corners))
paste_axle(out, OR, front_mask)

# red push arrow under the parts, along the axle direction (like step 1)
d = ImageDraw.Draw(out)
a, b = P(OL, (-24, 0, -21)), P(OL, (2, 0, -21))
d.line((a, b), fill=RED, width=1)
ang = math.atan2(b[1] - a[1], b[0] - a[0])
for s in (-1, 1):
    d.line((b, (b[0] - 8 * math.cos(ang + s * 0.4), b[1] - 8 * math.sin(ang + s * 0.4))), fill=RED, width=1)

if os.environ.get("DEBUG"):
    for x in range(0, int(AXLE) + 1, 4):
        q = P(OR, (x, 0, 0)); d.ellipse((q[0]-1, q[1]-1, q[0]+1, q[1]+1), fill=(0, 160, 255, 255))
        q = P(OL, (x, 0, 0)); d.ellipse((q[0]-1, q[1]-1, q[0]+1, q[1]+1), fill=(0, 160, 255, 255))
out.convert("RGB").save(os.path.join(IMG, "step_2_omni_axle.png"))
print(f"axle length {AXLE:.1f} mm")
