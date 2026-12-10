"""Step 5 image (step_4a_omni.png): occlusion fixes after split_step4.py. Run before renumber.py.

The motors in the top panel face the same way as in steps 6 and 7 (can end towards the front of
the robot), so the left motor's can now passes behind the front-axle tab, and the right motor's
wires would cover the caption, which is moved to the top of the panel here.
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

# caption: compose_motors.py removed it from the bottom of the panel (the motors cover that spot);
# put the original lettering back at the top, right of the step badge
box = (36, 450, 312, 500)
TOP = (70, 26)
g = orig.convert("L").crop(box)
ink = g.point(lambda v: 255 if v < 235 else 0).filter(ImageFilter.MaxFilter(3))
im.paste(orig.crop(box), TOP, ink)
im.save(path)
print("step_4a_omni.png: tab re-drawn on top, caption moved to the top")
