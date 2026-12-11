"""Set the step-number badge on each generated image to match Assembly_Instructions.md.

Step 2 was split into "slide the omni wheel onto the axle" (2) and "assemble the main chassis" (3),
so every later step moved up by one. Step 5 was then split into
"motors into the clip" (5) and "clip onto the chassis" (6). Run this last; it rewrites the badge in place.

Every badge (step 1 too) is redrawn from scratch: the originals have a hard-edged disc, so the disc
is drawn smooth at 8x and scaled down, with Loma digits (a humanist sans close to the original
Gill Sans-style numbers; package fonts-tlwg-loma).
"""
import os
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.dirname(HERE)
BADGES = {                       # image -> step number shown in its badge
    "step_1.png": 1,             # not generated: read from source/ (step_1.png is the original art)
    "step_2_omni_axle.png": 2,
    "step_2_omni.png": 3,
    "step_3_omni.png": 4,
    "step_4a_omni.png": 5,
    "step_4b_omni.png": 6,
    "step_5_wheels.png": 7,
}
FROM_SOURCE = {"step_1.png"}

FONT = "/usr/share/fonts/opentype/tlwg/Loma.otf"
K = 8                            # supersampling
C, R = 31.5, 31.5                # disc centre and radius, in pixel-edge units: the original disc
                                 # fills pixels 0-62, touching the image's top and left edges
DIGIT_H = 35                     # digit height in px, as measured on the original badges
N = 66                           # corner area handled

def clear_corner(im):
    """Remove the old hard-edged disc: white where it was, with the panel frame lines that run behind
    the badge carried on (the vertical line below the centre, the horizontal one right of it).
    The old discs differ a little in size and position between images, so each is found by flood
    filling its black (the frame lines are grey, 102, so the fill stops at them)."""
    bw = im.convert("L").crop((0, 0, N, N)).point(lambda v: 255 if v < 60 else 0)
    ImageDraw.floodfill(bw, (4, 31), 128)
    old = bw.point(lambda v: 255 if v == 128 else 0).filter(ImageFilter.MaxFilter(3)).load()
    px = im.load()
    for y in range(N):
        for x in range(N):
            if not old[x, y]:
                continue
            v = (255, 255, 255, 255)
            if y >= C:
                v = min(v, px[x, N])
            if x >= C:
                v = min(v, px[N, y])
            px[x, y] = v

def badge(n):
    """Smooth N x N RGBA badge for step n, transparent outside the disc."""
    big = Image.new("RGBA", (N * K, N * K), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    d.ellipse(((C - R) * K, (C - R) * K, (C + R) * K, (C + R) * K),
              fill=(0, 0, 0, 255))
    ft = ImageFont.truetype(FONT, 200)
    bb = ft.getbbox("2")
    ft = ImageFont.truetype(FONT, round(200 * DIGIT_H * K / (bb[3] - bb[1])))
    d.text((C * K, (C + 0.5) * K), str(n), font=ft, fill=(255, 255, 255, 255), anchor="mm",
           stroke_width=3, stroke_fill=(255, 255, 255, 255))   # 3/8 px heavier, like the originals
    return big.resize((N, N), Image.BOX)   # box: Lanczos rings at the disc edge

for name, n in BADGES.items():
    path = os.path.join(IMG, name)
    src = os.path.join(HERE, "source", name) if name in FROM_SOURCE else path
    im = Image.open(src).convert("RGBA")
    clear_corner(im)
    im.alpha_composite(badge(n))
    im.convert("RGB").save(path)
    print(f"{name}: badge {n}")
