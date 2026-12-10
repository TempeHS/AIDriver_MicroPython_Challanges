from PIL import Image
import caster
import os
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "step_4_motors.png")   # step 4 with the motors composited in
base = Image.open(SRC).convert("RGBA")
# top panel: chassis upright, wheel hangs under the chassis edge
out = caster.add_omni(base, 2.0, (127.0, 379.7),
                      band_seeds=[(100, 351), (200, 369)],
                      near_seeds=[(168, 385), (151, 385)])
# bottom panel: chassis flipped, wheel stands up between the tabs
out = caster.add_omni(out, 2.0, (133.3, 796.0),
                      near_seeds=[(181, 846), (155, 846)])
out.save(os.path.join(HERE, "step_4_omni.png"))   # in-between image, input to split_step4.py and step5.py
