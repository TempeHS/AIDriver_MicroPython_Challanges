"""Step 5 image (step_4a_omni.png): occlusion fixes after split_step4.py. Run before renumber.py.

The motors in the top panel face the same way as in steps 6 and 7 (can end towards the front of
the robot), so the left motor's can now passes behind the front-axle tab, and the right motor's
wires pass behind the caption. Both are re-drawn on top here.
"""
import os
from PIL import Image, ImageDraw, ImageFilter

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

# caption: wires go behind the text, with a thin white gap around each letter
box = (36, 450, 300, 500)
g = orig.convert("L").crop(box)
ink = g.point(lambda v: 255 if v < 200 else 0)
halo = ink.filter(ImageFilter.MaxFilter(5))
white = Image.new("RGB", g.size, (255, 255, 255))
region = im.crop(box)
region.paste(white, (0, 0), halo)
region.paste(orig.crop(box), (0, 0), ink.filter(ImageFilter.MaxFilter(3)))   # original glyphs, exact
im.paste(region, box[:2])
im.save(path)
print("step_4a_omni.png: tab and caption re-drawn on top")
