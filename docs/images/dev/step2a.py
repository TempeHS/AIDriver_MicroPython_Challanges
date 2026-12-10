"""Step 2 (first part): slide the omni wheel onto the middle of the axle.

Laid out like step_1.png: parts + red push arrow, big black arrow, result.
Writes docs/images/step_2_omni_axle.png.
"""
import math, os
from PIL import Image, ImageDraw
import render3d as r

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.dirname(HERE)
step1 = Image.open(os.path.join(IMG, "step_1.png")).convert("RGBA")
step2 = Image.open(os.path.join(IMG, "step_2.png")).convert("RGBA")

S = 2.2                     # px per mm (close to step 1's axle drawing)
AXLE = 42.0                 # axle length, mm
RED = (255, 90, 90, 255)
C30, S30 = r.C30, r.S30

def P(o, p):
    x, y, z = p
    return (o[0] + (x - y) * C30 * S, o[1] + ((x + y) * S30 - z) * S)

# frame from step 1, emptied, keeping its big black arrow; badge from step 2
out = step1.copy()
d = ImageDraw.Draw(out)
arrow = step1.crop((258, 142, 333, 189))
d.rectangle((15, 17, 524, 312), fill="white")
# swap only the badge numeral: paste step 2's badge disc (circle mask) over step 1's
disc = Image.new("L", (64, 64), 0)
ImageDraw.Draw(disc).ellipse((1, 1, 61, 61), fill=255)
out.paste(step2.crop((0, 0, 64, 64)), (0, 0), disc)
out.paste(arrow, (258, 142))

# left: axle with the wheel lined up beyond one end; right: wheel in the middle of the axle
OL, OR = (152.0, 166.0), (370.0, 145.0)
sc = r.Scene()
r.cross_axle(sc, 0, AXLE)
r.omni_wheel(sc, (-33.0, 0, 0))
lay, _, _ = r.render(sc, S, OL, out.size, line=1.1)
out.alpha_composite(lay)
sc = r.Scene()
r.cross_axle(sc, 0, AXLE)
r.omni_wheel(sc, (AXLE / 2, 0, 0))
lay, _, _ = r.render(sc, S, OR, out.size, line=1.1)
out.alpha_composite(lay)

# red push arrow under the parts, along the axle direction (like step 1)
d = ImageDraw.Draw(out)
a, b = P(OL, (-24, 0, -21)), P(OL, (2, 0, -21))
d.line((a, b), fill=RED, width=1)
ang = math.atan2(b[1] - a[1], b[0] - a[0])
for s in (-1, 1):
    d.line((b, (b[0] - 8 * math.cos(ang + s * 0.4), b[1] - 8 * math.sin(ang + s * 0.4))), fill=RED, width=1)

out.convert("RGB").save(os.path.join(IMG, "step_2_omni_axle.png"))
