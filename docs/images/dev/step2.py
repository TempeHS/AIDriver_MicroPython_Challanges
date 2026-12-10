import sys
from PIL import Image, ImageChops
import render3d as r, compose_lib as L
import os
HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.dirname(HERE)            # docs/images
SRC = os.path.join(HERE, "source", "step_2.png")
base = Image.open(SRC).convert("RGBA")
S = 2.4                                    # px/mm here (tab hole spacing 63.5 px = 26.4 mm)
C = (188.75, 773.75)                       # midway between the two tab cross holes
sc = r.Scene(); r.omni_wheel(sc)
lay, wz, wx = r.render(sc, S, C, base.size, line=r.LINE)
out = base.copy(); out.alpha_composite(lay)
seeds = [(210, 760), (198, 760), (217, 710)]   # near (right) tab: outer face, edge strip, top
tab = L.grow(L.fill_holes(L.flood(base, seeds)), 1)
out.paste(base, (0, 0), tab)
out.paste(base, (0, 0), L.colour_mask(base))
out.save(os.path.join(IMG, "step_2_omni.png"))
