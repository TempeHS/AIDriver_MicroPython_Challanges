# Assembly image working files

The scripts that make the assembly step images in `docs/images/`, the in-between images they pass to each other, and (in `source/`) the original images they were made from. Nothing in `source/` is ever changed; the scripts write new files.

## Rebuild the step images

Needs Python 3 with `numpy`, `Pillow` and `cairosvg` (`pip install numpy pillow cairosvg`). Run from any folder, in this order:

```bash
python3 docs/images/dev/compose_motors.py  # -> dev/step_4_motors.png (TT motors in the brackets)
python3 docs/images/dev/step2a.py          # -> step_2_omni_axle.png (step 2: omni wheel onto the axle)
python3 docs/images/dev/step2.py           # -> step_2_omni.png      (step 3: main chassis)
python3 docs/images/dev/step3.py           # -> step_3_omni.png      (step 4: motor brackets)
python3 docs/images/dev/step4.py           # -> dev/step_4_omni.png  (motors + omni wheel, both panels)
python3 docs/images/dev/split_step4.py     # -> step_4a_omni.png + step_4b_omni.png (steps 5 and 6)
python3 docs/images/dev/fix_step4a.py      # -> step_4a_omni.png: axle tab and caption back in front of the motor, "cables face inwards" note (needs the Loma font, fonts-tlwg-loma)
python3 docs/images/dev/step5.py           # -> step_5_wheels.png    (step 7: wheels onto the motors)
python3 docs/images/dev/renumber.py        # last: magenta -> red, removes the panel frames, redraws every step badge (smooth disc, Loma digits) and trims to a 12 px margin; step_1.png included
```

Outputs without `dev/` go in `docs/images/`. The output file names keep the old step numbers; `renumber.py` puts the current step number on each badge.

## Folders

### `source/`: the originals

| File | Used for |
| --- | --- |
| `step_1.png` | The axle drawing in step 2, and the "1" badge. Also step 1 itself: `renumber.py` writes it to `docs/images/step_1.png` with a redrawn badge. |
| `step_2.png` | Base drawing for step 3; the "5" badge digit. |
| `step_3.png` | Base drawing for step 4. |
| `step_4.png` | Base drawing for steps 5, 6 and 7. |
| `attach_wheels.gif` | Reference for the TT wheel shape (the original wheels-step animation). |
| `screw_terminals.png` | Reference photo for the screw-terminal animation (`app/screw-terminals.html`). |

### `dev/`: scripts and in-between images

| File | What it is |
| --- | --- |
| `render3d.py` | Small z-buffer line renderer in the guide's isometric projection, plus 3D models of the omni wheel, TT wheel and cross axle. `LINE` sets the line weight to match the originals. |
| `compose_lib.py` | Compositing helpers: face flood-fills, hole filling, keeping the pink/red guides on top. |
| `caster.py` | Places the omni wheel on the caster axle in an existing step image (handles the chassis edge and near tab in front). |
| `tt_motor_iso.py` | TT motor drawing (flat SVG, front/rear views, optional inverted). Used by `compose_motors.py`. |
| `compose_motors.py` | Composites the motors into both panels of `step_4.png`. |
| `step2a.py`, `step2.py` … `step5.py`, `split_step4.py`, `fix_step4a.py`, `renumber.py` | One script per output. Pixel positions and scales measured from the originals are at the top of each. |
| `step_4_motors.png` | Step 4 with the motors in: input to `step4.py` and `step5.py`. |
| `step_4_omni.png` | Step 4 with motors and omni wheel: input to `split_step4.py` and `step5.py`. |
| `step_4a_tab.png` | Clean copy of the front-axle tab area, used by `fix_step4a.py`. |

In every view each motor's can end faces the front of the robot and both sets of wires point to the middle; the left motor is the inverted one. Each wheel's hub (the TT fitting) faces its motor.

## Animations

The screw-terminal and ultrasonic animations are web pages in `app/` (`screw-terminals.html`, `ultrasonic-wiring.html`). The GIFs in `docs/images/` are captured from them with headless Chrome: open each page at `?t=<seconds>#embed` (it shows the exact frame at that time), screenshot at 800 × 550 every 0.1 s across one loop, and join the frames into a GIF.

## Measurements

- Steps 3 and 4 are drawn at about 2 px per mm; step 2 at about 2.4 px per mm.
- Axles and motor shafts run along screen down-right (30°), matching the original drawings.
- Lines are about 1.1 px of ink, like the originals (`render3d.LINE = 0.75`, motor `STROKE = 0.7`).
