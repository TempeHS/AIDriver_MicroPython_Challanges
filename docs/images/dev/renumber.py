"""Set the step-number badge on each generated image to match Assembly_Instructions.md.

Step 2 was split into "slide the omni wheel onto the axle" (2) and "assemble the main chassis" (3),
so every later step moved up by one. Step 5 was then split into
"motors into the clip" (5) and "clip onto the chassis" (6). Run this last; it rewrites the badge in place.

Every badge (step 1 too) is redrawn from scratch: the originals have a hard-edged disc, so the disc
is drawn smooth at 8x and scaled down, with Loma digits (a humanist sans close to the original
Gill Sans-style numbers; package fonts-tlwg-loma).

It also turns the original artwork's magenta call-outs (steps 3 and 6) red, to match the red guide marks,
and removes the grey rounded frame around each panel (the frames sat at different margins and ran
off the image edges; the docs put each step on its own card instead), then trims every image to its
drawing with the same margin.
"""
import os
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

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

FRAME_GREY, MARGIN = 102, 12

def _runs(idx):
    """Group sorted indices into runs of consecutive values -> list of (first, last)."""
    out = []
    for i in idx:
        if out and i == out[-1][1] + 1:
            out[-1][1] = i
        else:
            out.append([i, i])
    return out

def remove_frames(im):
    """Find each panel frame (long straight runs of FRAME_GREY), fit its rounded rectangle and
    whiten the grey along it. Black drawing lines that cross the frame are kept."""
    g = im.convert("L")
    rgb = im.convert("RGB")
    W, H = im.size
    px = rgb.load()
    grey = Image.new("L", im.size, 0)
    gp = grey.load()
    for y in range(H):
        for x in range(W):
            r, gg, b = px[x, y]
            if max(r, gg, b) - min(r, gg, b) < 6 and abs(r - FRAME_GREY) <= 6:
                gp[x, y] = 255
    rows = [y for y in range(H) if sum(gp[x, y] > 0 for x in range(W)) > W * 0.3]
    cols = [x for x in range(W) if sum(gp[x, y] > 0 for y in range(H)) > H * 0.3]
    rr, cc = _runs(rows), _runs(cols)
    if len(cc) < 2 or len(rr) < 2:
        return
    x0, x1 = (cc[0][0] + cc[0][1]) / 2, (cc[-1][0] + cc[-1][1]) / 2
    band = Image.new("L", im.size, 0)
    for i in range(0, len(rr) - 1, 2):                   # one frame per pair of horizontal sides
        y0, y1 = (rr[i][0] + rr[i][1]) / 2, (rr[i + 1][0] + rr[i + 1][1]) / 2
        best = None
        for rad in range(6, 50, 2):                      # corner radius that covers most frame grey
            m = Image.new("L", im.size, 0)
            ImageDraw.Draw(m).rounded_rectangle((x0, y0, x1, y1), radius=rad, outline=255, width=3)
            hit = ImageChops.multiply(m, grey).histogram()[255]
            if best is None or hit > best[0]:
                best = (hit, m)
        band = ImageChops.lighter(band, best[1])
    band = band.filter(ImageFilter.MaxFilter(7))          # cover the anti-aliased edges too
    bp, ip, lp = band.load(), im.load(), g.load()
    for y in range(H):
        for x in range(W):
            if bp[x, y] and lp[x, y] >= 70:                # keep black ink crossing the frame
                r, gg, b, a = ip[x, y]
                if max(r, gg, b) - min(r, gg, b) < 12:     # grey only: leave red marks alone
                    ip[x, y] = (255, 255, 255, 255)

def trim(im):
    """Crop to the drawing plus MARGIN on the right and bottom; the badge keeps the top-left corner."""
    ink = im.convert("L").point(lambda v: 255 if v < 235 else 0)
    box = ink.getbbox()
    return im.crop((0, 0, min(im.width, box[2] + MARGIN), min(im.height, box[3] + MARGIN)))

def magenta_to_red(im):
    """Magenta (and its anti-aliased tints, r and b both well above g) -> the same shade of red."""
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if r - g > 18 and b - g > 18:
                px[x, y] = (r, g, g, a)

for name, n in BADGES.items():
    path = os.path.join(IMG, name)
    src = os.path.join(HERE, "source", name) if name in FROM_SOURCE else path
    im = Image.open(src).convert("RGBA")
    magenta_to_red(im)
    remove_frames(im)
    clear_corner(im)
    im.alpha_composite(badge(n))
    im = trim(im)
    im.convert("RGB").save(path)
    print(f"{name}: badge {n}")
