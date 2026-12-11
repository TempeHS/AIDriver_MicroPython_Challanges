"""Step 5: push the TT wheels onto the motor shafts (exploded panel, then fitted panel)."""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageChops, ImageFilter
import render3d as r, compose_lib as L

import os
HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.dirname(HERE) + os.sep
src = Image.open(os.path.join(HERE, "step_4_omni.png")).convert("RGBA")              # step 4 + motors + omni wheel
orig4 = Image.open(os.path.join(HERE, "source", "step_4.png")).convert("RGBA")
mot4 = Image.open(os.path.join(HERE, "step_4_motors.png")).convert("RGBA")
step2 = Image.open(os.path.join(HERE, "source", "step_2.png")).convert("RGBA")

S = 2.0
C30, S30 = r.C30, r.S30
BL = (209.4, 707.9)                 # left bracket origin (near/outer/board corner), step-4 pixels
CX, CY, CZ = 29.45, 22.9, 26.0      # bracket box
SHAFT_Y, SHAFT_Z = -28.5, 13.3      # motor shaft line in bracket world coords
RED = (255, 90, 90, 255)
FRAME = (102, 102, 102, 255)

def P(o, p):
    x, y, z = p
    return (o[0] + (x - y) * C30 * S, o[1] + ((x + y) * S30 - z) * S)

# ---------------------------------------------------------------- panel content from step 4 bottom
y0 = 553
content = src.crop((0, y0, 544, 1059))
d = ImageDraw.Draw(content)
W0, H0 = content.size
# frame strokes and corners -> white
for box in [(0, 0, W0, 9), (0, H0 - 9, W0, H0), (0, 0, 14, H0), (W0 - 10, 0, W0, H0)]:
    d.rectangle(box, fill="white")
for cx0, cy0 in [(0, 0), (W0 - 34, 0), (0, H0 - 34), (W0 - 34, H0 - 34)]:
    d.rectangle((cx0, cy0, cx0 + 34, cy0 + 34), fill="white")
d.rectangle((258, 0, 308, 24), fill="white")                 # tip of the big step-4 arrow
d.rectangle((285, 925 - y0, 505, 1015 - y0), fill="white")   # step-4 caption
# pink callouts: remove, then reconnect any black line they crossed
a = np.asarray(content).copy()
ai = a[..., :3].astype(int)
pink = (ai[..., 0] - ai[..., 1] > 18) & (ai[..., 2] - ai[..., 1] > 18)     # magenta incl. faint edges
dark = (a[..., :3].min(axis=2) < 140) & ~pink
fill = np.zeros_like(pink)
for (dy1, dx1), (dy2, dx2) in [((0, -2), (0, 2)), ((-2, 0), (2, 0)), ((-2, -2), (2, 2)), ((-2, 2), (2, -2))]:
    fill |= np.roll(np.roll(dark, -dy1, 0), -dx1, 1) & np.roll(np.roll(dark, -dy2, 0), -dx2, 1)
a[pink] = (255, 255, 255, 255)
a[pink & fill] = (60, 60, 60, 255)
content = Image.fromarray(a, "RGBA")

# ---------------------------------------------------------------- occluders for the far (left) wheel
def left_front_mask(o):
    """Left bracket + left motor silhouette, in panel-content pixels (origin o = BL there)."""
    hexa = [P(o, (x, y, z)) for x, y, z in [(0, 0, CZ), (0, -CY, CZ), (CX, -CY, CZ), (CX, -CY, 0), (CX, 0, 0), (0, 0, 0)]]
    m = L.polygon_mask(content.size, hexa)
    diff = ImageChops.difference(mot4.convert("L"), orig4.convert("L")).crop((0, y0, 544, 1059))
    diff = diff.point(lambda v: 255 if v > 40 else 0)
    keep = Image.new("L", content.size, 0)
    ImageDraw.Draw(keep).rectangle((120, 600 - y0, 330, 770 - y0), fill=255)   # left motor area only
    diff = ImageChops.multiply(diff, keep)
    m = ImageChops.lighter(m, L.grow(diff, 1))
    return L.grow(L.fill_holes(m), 1)

def wheel_layer(o, centre, facing, size):
    sc = r.Scene(); r.tt_wheel(sc, centre, facing=facing)
    return r.render(sc, S, o, size, line=r.LINE)

def dashed(draw, a, b, dash=5, gap=4, width=1, fill=RED):
    (x0, y0_), (x1, y1) = a, b
    n = math.hypot(x1 - x0, y1 - y0_)
    ux, uy = (x1 - x0) / n, (y1 - y0_) / n
    t = 0.0
    while t < n:
        e = min(t + dash, n)
        draw.line((x0 + ux * t, y0_ + uy * t, x0 + ux * e, y0_ + uy * e), fill=fill, width=width)
        t += dash + gap

ARROW = (255, 0, 0, 255)           # push arrows: pure red, as in the original artwork

def arrow(draw, a, b, fill=ARROW):
    draw.line((a, b), fill=fill, width=2)
    ang = math.atan2(b[1] - a[1], b[0] - a[0])
    for s in (-1, 1):
        draw.line((b, (b[0] - 9 * math.cos(ang + s * 0.45), b[1] - 9 * math.sin(ang + s * 0.45))), fill=fill, width=2)

def panel(explode):
    """Returns the panel content image with the two TT wheels added."""
    pad_l, pad_t, pad_r = 30, 50, 120
    cv = Image.new("RGBA", (W0 + pad_l + pad_r, H0 + pad_t), "white")
    cv.paste(content, (pad_l, pad_t))
    base = cv.copy()
    o = (BL[0] + pad_l, BL[1] - y0 + pad_t)
    e = 24.0 if explode else 0.0
    # left wheel (far side): behind the bracket, the motor and the board
    lay, wz, wx = wheel_layer(o, (-14.5 - e, SHAFT_Y, SHAFT_Z), +1, cv.size)   # hub faces its motor (inwards)
    front = Image.new("L", cv.size, 0)
    lf = left_front_mask((BL[0], BL[1] - y0))
    front.paste(lf, (pad_l, pad_t))
    board_hidden = L.wz_mask(wz - wx, lambda v: v < 0)            # below the board's top plane at its edge
    hide = ImageChops.lighter(front, board_hidden)
    lay.putalpha(ImageChops.multiply(lay.getchannel("A"), ImageChops.invert(hide)))
    cv.alpha_composite(lay)
    # right wheel (near side): in front of everything
    lay2, _, _ = wheel_layer(o, (124.0 + e, SHAFT_Y, SHAFT_Z), -1, cv.size)   # hub faces its motor (inwards)
    cv.alpha_composite(lay2)
    if explode:
        dr = ImageDraw.Draw(cv)
        # guide lines along each shaft, and push arrows
        dashed(dr, P(o, (118, SHAFT_Y, SHAFT_Z)), P(o, (124 + e + 16, SHAFT_Y, SHAFT_Z)))
        dashed(dr, P(o, (-7, SHAFT_Y, SHAFT_Z)), P(o, (-14.5 - e - 16, SHAFT_Y, SHAFT_Z)))
        arrow(dr, P(o, (124 + e + 4, SHAFT_Y + 38, SHAFT_Z - 20)), P(o, (124 + e - 20, SHAFT_Y + 38, SHAFT_Z - 20)))
        arrow(dr, P(o, (-14.5 - e - 4, SHAFT_Y - 38, SHAFT_Z + 20)), P(o, (-14.5 - e + 20, SHAFT_Y - 38, SHAFT_Z + 20)))
    return cv

def framed(img, badge=None):
    w, h = img.size
    out = Image.new("RGBA", (w + 12, h + 24), "white")
    out.paste(img, (6, 12))
    dr = ImageDraw.Draw(out)
    dr.rounded_rectangle((6, 16, w + 5, h + 20), radius=30, outline=FRAME, width=3)
    if badge:
        dr.ellipse((0, 0, 62, 62), fill=(0, 0, 0, 255))
        glyph = step2.crop((80, 672, 98, 698)).convert("L")
        glyph = glyph.resize((int(glyph.width * 1.7), int(glyph.height * 1.7)), Image.LANCZOS)
        white = Image.new("RGBA", glyph.size, (255, 255, 255, 255))
        mask = ImageChops.invert(glyph).point(lambda v: min(255, int(v * 1.3)))
        out.paste(white, (31 - glyph.width // 2, 31 - glyph.height // 2), mask)
    return out

p1 = framed(panel(True), badge="5")
p2 = framed(panel(False))
arr = orig4.crop((260, 495, 306, 576))
am = arr.convert("L").point(lambda v: 255 if v < 60 else 0)
W = p1.width
canvas = Image.new("RGBA", (W, p1.height + 70 + p2.height), "white")
canvas.paste(p1, (0, 0))
canvas.paste(p2, (0, p1.height + 70))
ax = W // 2 - arr.width // 2
canvas.paste(Image.new("RGBA", arr.size, (0, 0, 0, 255)), (ax, p1.height - 6), am)
canvas.convert("RGB").save(IMG + "step_5_wheels.png")
print(canvas.size)
