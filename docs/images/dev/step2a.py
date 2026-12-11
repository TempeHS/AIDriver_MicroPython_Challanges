"""Step 2 (first part): slide the omni wheel onto the middle of the axle.

Laid out like step_1.png: parts + red push arrow, big black arrow, result.
The wheel and a short + axle are rendered in 3D; the step 1 axle drawing only sets where the axle sits.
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
RED = (255, 0, 0, 255)           # pure red, as in the original artwork
C30, S30 = r.C30, r.S30

def P(o, p):
    x, y, z = p
    return (o[0] + (x - y) * C30 * S, o[1] + ((x + y) * S30 - z) * S)

# ---------------------------------------------------------------- where the step 1 axle sits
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

# ---------------------------------------------------------------- frame: step 1's, with step 2's badge
out = step1.copy()
d = ImageDraw.Draw(out)
arrow = step1.crop((258, 142, 333, 189))
d.rectangle((15, 17, 524, 312), fill="white")
disc = Image.new("L", (64, 64), 0)
ImageDraw.Draw(disc).ellipse((1, 1, 61, 61), fill=255)
out.paste(step2.crop((0, 0, 64, 64)), (0, 0), disc)
out.paste(arrow, (258, 142))

# the wheel's bore is drawn bigger than in later steps so the + axle fits inside it
BORE = 4.7

# The axle is drawn in 3D (not cut from step 1) so it is short and its + section fits the wheel's
# (two slotted plies with rounded corners, as in the original drawing)
# bore: arm 4.2 mm, ply 1.5 mm -> corners 4.46 mm from the centre, inside BORE.
AXLE_LEN, ARM, PLY = 32.0, 4.2, 1.5
CORNER = 1.8                            # rounded ply corners, like the step 1 drawing
SHIFT = (AXLE - AXLE_LEN) / 2           # keep each axle centred where the step 1 axle was

def parts(img, origin, wheel_x):
    sc = r.Scene()
    r.omni_wheel(sc, (wheel_x, 0, 0), bore=BORE)
    r.ply_axle(sc, AXLE_LEN, arm=ARM, t=PLY, r=CORNER)
    lay, _, _ = r.render(sc, S, origin, img.size, line=r.LINE)
    img.alpha_composite(lay)

# left: wheel lined up beyond the axle's far end
OL = (152.0, 166.0)
parts(out, P(OL, (SHIFT, 0, 0)), -33.0 - SHIFT)

# right: wheel in the middle of the axle
OR = (370.0, 145.0)
parts(out, P(OR, (SHIFT, 0, 0)), AXLE_LEN / 2)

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
