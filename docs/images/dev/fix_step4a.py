"""Step 5 image (step_4a_omni.png): occlusion fixes after split_step4.py. Run before renumber.py.

The motors in the top panel face the same way as in steps 6 and 7 (can end towards the front of
the robot), so the left motor's can now passes behind the front-axle tab, and the right motor's
wires would cover the caption, which is moved to the top of the panel here.
"""
import os
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.dirname(HERE)
path = os.path.join(IMG, "step_4a_omni.png")
im = Image.open(path).convert("RGB")
orig = Image.open(os.path.join(HERE, "source", "step_4.png")).convert("RGB")

# front-axle tab plate (left side): drawn from the original artwork with the omni wheel added
tab = os.path.join(HERE, "step_4a_tab.png")      # tab + omni wheel, cropped from the earlier render
m = Image.new("L", im.size, 0)
ImageDraw.Draw(m).polygon([(146, 371), (185, 371), (186, 400), (176, 421), (160, 424), (146, 412)],
                          fill=255)
im.paste(Image.open(tab).convert("RGB"), (0, 0), m)

# caption: compose_motors.py removed it from the bottom of the panel (the motors cover that spot);
# put the original lettering back at the top, right of the step badge
box = (36, 450, 312, 500)
TOP = (70, 26)
g = orig.convert("L").crop(box)
ink = g.point(lambda v: 255 if v < 235 else 0).filter(ImageFilter.MaxFilter(3))
im.paste(orig.crop(box), TOP, ink)

# note: both motors' cables face inwards (towards the middle of the robot), styled like the
# red like the original guide marks. Drawn at 4x and scaled down for smooth lines.
FONT = "/usr/share/fonts/opentype/tlwg/Loma.otf"   # humanist sans close to the caption lettering
K = 4
MAG = (255, 0, 0, 255)          # pure red, as in the original artwork
LINES = ["Both motors: cables face", "inwards (to the middle)"]
TEXT_XY = (22, 456)
CIRCLES = [((218, 436), 17), ((292, 473), 17)]       # left motor cables, right motor cables
LEADERS = [((110, 454), (160, 418), (201, 432)),     # start, bezier control, end (on circle)
           ((196, 488), (240, 500), (275, 476))]

ov = Image.new("RGBA", (im.width * K, im.height * K), (0, 0, 0, 0))
d = ImageDraw.Draw(ov)
for (cx, cy), r in CIRCLES:
    d.ellipse([(cx - r) * K, (cy - r) * K, (cx + r) * K, (cy + r) * K], outline=MAG, width=K)
for p0, c, p1 in LEADERS:
    pts = []
    for i in range(41):
        t = i / 40
        pts.append(tuple(((1 - t) ** 2 * p0[j] + 2 * (1 - t) * t * c[j] + t * t * p1[j]) * K for j in (0, 1)))
    d.line(pts, fill=MAG, width=K, joint="curve")
ft = ImageFont.truetype(FONT, 16 * K)
for i, txt in enumerate(LINES):
    d.text((TEXT_XY[0] * K, (TEXT_XY[1] + 20 * i) * K), txt, font=ft, fill=(0, 0, 0, 255),
           stroke_width=1, stroke_fill=(0, 0, 0, 255))
ov = ov.resize(im.size, Image.BOX)   # box: Lanczos rings at sharp edges
im = Image.alpha_composite(im.convert("RGBA"), ov).convert("RGB")

im.save(path)
print("step_4a_omni.png: tab re-drawn on top, caption moved to the top, cable note added")
