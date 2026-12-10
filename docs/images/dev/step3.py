from PIL import Image
import caster
import os
HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.dirname(HERE)            # docs/images
SRC = os.path.join(HERE, "source", "step_3.png")
base = Image.open(SRC).convert("RGBA")
out = caster.add_omni(base, 2.0, (130.3, 480.1),
                      band_seeds=[(100, 450), (200, 470)],
                      near_seeds=[(178, 483), (154, 485)])
out.save(os.path.join(IMG, "step_3_omni.png"))
