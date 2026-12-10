# Assembly image working files

Scripts and part drawings used to make the assembly step images in `docs/images/`.
The original step images (`step_1.png` … `step_4.png`) are never modified; the scripts write new files next to them.

## Rebuild the step images

Needs Python 3 with `numpy`, `Pillow` and `cairosvg` (`pip install numpy pillow cairosvg`). Run from any folder, in this order:

```bash
python3 docs/images/dev/compose_motors.py  # -> docs/images/dev/step_4_motors.png (TT motors in the brackets)
python3 docs/images/dev/step2a.py  # -> docs/images/step_2_omni_axle.png (omni wheel onto the axle)
python3 docs/images/dev/step2.py   # -> docs/images/step_2_omni.png  (omni wheel between the axle tabs)
python3 docs/images/dev/step3.py   # -> docs/images/step_3_omni.png  (omni wheel on the caster)
python3 docs/images/dev/step4.py   # -> docs/images/step_4_omni.png  (motors + omni wheel, both panels)
python3 docs/images/dev/split_step4.py  # -> docs/images/step_4a_omni.png + step_4b_omni.png (steps 5 and 6)
python3 docs/images/dev/fix_step4a.py   # -> step_4a_omni.png: axle tab and caption back in front of the motor
python3 docs/images/dev/step5.py   # -> docs/images/step_5_wheels.png (TT wheels onto the motor shafts)
python3 docs/images/dev/renumber.py  # last: sets each image's step badge to match the instructions
```

`step5.py` builds on `step_4_omni.png`, so run `step4.py` first.

## Files

| File | What it is |
| --- | --- |
| `render3d.py` | Small z-buffer line renderer in the guide's isometric projection, plus 3D models of the omni wheel, TT wheel and cross axle. |
| `compose_lib.py` | Compositing helpers: face flood-fills, hole filling, keeping the pink/red guides on top. |
| `caster.py` | Places the omni wheel on the caster axle in an existing step image (handles the chassis edge and near tab in front). |
| `step2a.py`, `step2.py` … `step5.py`, `split_step4.py`, `renumber.py` | One script per output image. Pixel positions and scales measured from the originals are at the top of each. `renumber.py` sets the badges (file names keep their original step numbers). |
| `omni3d.py` | Standalone omni wheel drawing -> `omni_wheel.png`. |
| `wheels.py` | Standalone flat-SVG TT wheel drawing -> `tt_wheel.svg` (`python3 wheels.py tt tt_wheel.svg`). |
| `tt_motor_iso.py` | TT motor drawing (flat SVG, front/rear views, optional inverted). Used by `compose_motors.py`. |
| `compose_motors.py` | Composites the motors into both panels of `step_4.png` -> `step_4_motors.png`. Input to `step4.py` and `step5.py`. |
| `step_4a_tab.png` | Clean copy of the front-axle tab area, used by `fix_step4a.py`. |
| `tt_motor*.png/svg`, `tt_wheel.*`, `omni_wheel.png` | Standalone part drawings. |

In both panels each motor's can end faces the front of the robot, and both sets of wires point to the middle. The left motor is the inverted one.

## Measurements

- Steps 3 and 4 are drawn at about 2 px per mm; step 2 at about 2.4 px per mm.
- Axles and motor shafts run along screen down-right (30°), matching the original drawings.
