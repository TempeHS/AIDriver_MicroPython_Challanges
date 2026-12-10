"""Set the step-number badge on each generated image to match Assembly_Instructions.md.

Step 2 was split into "slide the omni wheel onto the axle" (2) and "assemble the main chassis" (3),
so every later step moved up by one. Step 5 was then split into
"motors into the clip" (5) and "clip onto the chassis" (6). Run this last; it rewrites the badge in place.
"""
import os
from PIL import Image, ImageDraw, ImageFont, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.dirname(HERE)
BADGES = {                       # image -> step number shown in its badge
    "step_2_omni_axle.png": 2,
    "step_2_omni.png": 3,
    "step_3_omni.png": 4,
    "step_4a_omni.png": 5,
    "step_4b_omni.png": 6,
    "step_5_wheels.png": 7,
}

def disc_mask():
    m = Image.new("L", (64, 64), 0)
    ImageDraw.Draw(m).ellipse((1, 1, 61, 61), fill=255)
    return m

def badge(n):
    """64x64 badge image for step n, using the original artwork's digits where they exist."""
    originals = {1: "step_1.png", 2: "step_2.png", 3: "step_3.png", 4: "step_4.png"}
    if n in originals:
        return Image.open(os.path.join(HERE, "source", originals[n])).convert("RGBA").crop((0, 0, 64, 64))
    b = Image.new("RGBA", (64, 64), (255, 255, 255, 255))
    ImageDraw.Draw(b).ellipse((1, 1, 61, 61), fill=(0, 0, 0, 255))
    white = Image.new("RGBA", (64, 64), (255, 255, 255, 255))
    if n == 5:
        # the "5" part label in step_2.png is the same typeface as the badges
        g = Image.open(os.path.join(HERE, "source", "step_2.png")).convert("L").crop((80, 672, 98, 698))
        g = g.resize((int(g.width * 1.7), int(g.height * 1.7)), Image.LANCZOS)
        mask = ImageChops.invert(g).point(lambda v: min(255, int(v * 1.3)))
        b.paste(white.crop((0, 0) + g.size), (31 - g.width // 2, 31 - g.height // 2), mask)
    else:
        # no source glyph for this digit in the artwork: closest available font
        d = ImageDraw.Draw(b)
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 44)
        d.text((31, 32), str(n), font=font, fill=(255, 255, 255, 255), anchor="mm",
               stroke_width=1, stroke_fill=(255, 255, 255, 255))
    return b

for name, n in BADGES.items():
    path = os.path.join(IMG, name)
    im = Image.open(path).convert("RGBA")
    im.paste(badge(n), (0, 0), disc_mask())
    im.convert("RGB").save(path)
    print(f"{name}: badge {n}")
