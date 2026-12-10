"""Helpers for compositing rendered parts into the assembly-guide PNGs."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageFont

FONT = "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"


def ink_free(img, thr=235):
    """bool array: True where the pixel is (near) white paper."""
    a = np.asarray(img.convert("RGB")).astype(int)
    return a.min(axis=2) > thr


def flood(img, seeds, verbose=True, max_area=20000):
    """Mask of the white faces containing the seed points (ink, incl. red/pink, stops the fill)."""
    free = Image.fromarray((ink_free(img) * 255).astype(np.uint8), "L")
    m = Image.new("L", img.size, 0)
    for s in seeds:
        tmp = free.copy()
        if tmp.getpixel(s) != 255:          # nudge to the nearest paper pixel
            near = [(s[0] + dx, s[1] + dy) for r_ in range(1, 4) for dx in range(-r_, r_ + 1)
                    for dy in range(-r_, r_ + 1) if tmp.getpixel((s[0] + dx, s[1] + dy)) == 255]
            if not near:
                print("  seed on ink, skipped:", s); continue
            s = near[0]
        ImageDraw.floodfill(tmp, s, 128)
        filled = tmp.point(lambda v: 255 if v == 128 else 0)
        area = filled.histogram()[255]
        if verbose:
            print(f"  seed {s}: {area} px" + ("  -> leaked, ignored" if area > max_area else ""))
        if area > max_area:
            continue
        m = ImageChops.lighter(m, filled)
    return m


def fill_holes(mask):
    """Fill enclosed holes in a mask (e.g. the cross hole drawn inside a tab face)."""
    w, h = mask.size
    inv = ImageChops.invert(mask.point(lambda v: 255 if v > 127 else 0))
    big = Image.new("L", (w + 2, h + 2), 255)
    big.paste(inv, (1, 1))
    ImageDraw.floodfill(big, (0, 0), 0)
    holes = big.crop((1, 1, w + 1, h + 1))
    return ImageChops.lighter(mask, holes)


def grow(mask, n=1):
    for _ in range(n):
        mask = mask.filter(ImageFilter.MaxFilter(3))
    return mask


def polygon_mask(size, *polys):
    m = Image.new("L", size, 0)
    d = ImageDraw.Draw(m)
    for p in polys:
        d.polygon(p, fill=255)
    return m


def colour_mask(img):
    """Pink callouts and red guide lines."""
    a = np.asarray(img.convert("RGB")).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = (r > 150) & ((r - g) > 50)
    return Image.fromarray((m * 255).astype(np.uint8), "L")


def wz_mask(wz, test):
    with np.errstate(invalid="ignore"):
        m = np.nan_to_num(test(wz), nan=False)
    return Image.fromarray((m * 255).astype(np.uint8), "L")


def text(img, xy, s, size=15, fill=(0, 0, 0)):
    d = ImageDraw.Draw(img)
    d.text(xy, s, font=ImageFont.truetype(FONT, size), fill=fill)
