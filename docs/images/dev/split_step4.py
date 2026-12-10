"""Split step_4_omni.png into its two panels, dropping the black arrow between them.

Writes docs/images/step_4a_omni.png (motors into the clip) and step_4b_omni.png (clip onto the chassis).
Run after step4.py.
"""
import os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.dirname(HERE)
im = Image.open(os.path.join(HERE, "step_4_omni.png")).convert("RGB")
px = im.load()

# remove the big black arrow (pure black pixels between the panels)
for y in range(494, 582):
    for x in range(256, 310):
        px[x, y] = (255, 255, 255)
# re-draw the two frame edges the arrow crossed, by copying a clean stretch of each
for y0, y1 in ((515, 522), (553, 560)):
    strip = im.crop((195, y0, 250, y1))
    for x in range(250, 315, strip.width):
        im.paste(strip, (x, y0))

im.crop((0, 0, im.width, 526)).save(os.path.join(IMG, "step_4a_omni.png"))
im.crop((0, 549, im.width, im.height)).save(os.path.join(IMG, "step_4b_omni.png"))
