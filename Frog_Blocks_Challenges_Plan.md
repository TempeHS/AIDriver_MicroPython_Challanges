# Frog Hop: Block Coding Challenges – Plan

> **Status (10 Dec 2026): built.** All 22 levels are in [app/frog.html](app/frog.html) with tests. Where the build differs from the plan below, the text has been updated; the remaining decisions are under [Open questions](#open-questions).

## Objective

Build our own block-coding puzzles into the AIDriver web app to replace the external Blockly Games links in the challenge docs.

Students guide a **frog hopping across lily pads** with blocks. Each level teaches one logic skill that the AIDriver challenges need. Beside the blocks, students see the **same logic as AIDriver Python**, updating as they snap blocks together. The puzzles don't copy the AIDriver challenges. They teach the thinking, so that when students reach the robot, the Python looks familiar.

```
 Blocks (solve the puzzle)  ──►  Frog acts it out  ──►  Same logic as AIDriver Python
```

### Goals

- Teach sequencing, loops, variables, sensing, decisions, functions, algorithms and debugging, in the order the AIDriver challenges need them.
- Make the generated Python **valid AIDriver code** in the same style as our starter code: `my_robot`, `hold_state`, counter `while` loops, and plain AIDriver calls (`my_robot.drive_forward`, `hold_state`, `my_robot.brake`) rather than made-up helpers.
- Keep the frog's abilities close to the robot's. The frog can **only look straight ahead**, as the robot's single ultrasonic sensor does. Algorithms learned on the frog then carry over to the robot.
- Run as part of the existing static GitHub Pages site, with no backend.

### Non-goals

- Turning Python back into blocks (one way only).
- Recreating the AIDriver challenges inside the frog levels.
- Copying Blockly Games or any other existing puzzle game. Levels, art and theme are our own. We use only the open-source **Blockly** library (Apache-2.0).
- Tuned motor values. The Python shows the *logic*. Calibrating speeds and times stays part of the robot challenges.

---

## The Pond (game rules)

The level is a grid of tiles:

| Tile | Meaning |
|---|---|
| Lily pad | Safe to land on |
| Water | Hopping in = **splash**, level failed |
| Log | Blocks hops and the frog's view. Hopping into it = **bonk**, level failed |
| Reeds | The pond's edge. Blocks like a log |
| Flower | Goal pad |
| Fly | Collectable. Some levels require every fly |
| Mist pad | While the frog stands on it, its eyes read `-1` |
| Morning mist | Covers the whole pond: the first few looks read `-1`, then it lifts |

**Frog abilities:** hop forward one pad, turn left or right 90°, look ahead, croak (print a message). Looking ahead gives the distance in mm to the nearest log or the pond's edge (**1 pad = 300 mm**), measured from the middle of the frog's pad: a log on the next pad reads 150 mm. Like the robot's sensor, the eyes see over water, so water isn't an obstacle to them.

**Run ends when** the program finishes, the frog splashes or bonks, or the **step limit** (e.g. 200 actions) is hit. The step limit catches infinite loops. Most levels are won by **stopping on the flower** when the program ends: their ponds have a ring of water round the lily pads, so a hop too many splashes. Levels built on "repeat forever" (which never finishes by itself) end as soon as the frog reaches the flower, and Eat Every Fly ends with the last fly.

**Must use:** from Stage 2 on, each level names the structures it practises (`requires`). A program without them doesn't complete the level, even if the frog reaches the flower. This is a hard rule: the structure is the point of the level.

**Stars:** ★ solved, ★★ within 2 blocks of the target (`maxBlocks`), ★★★ at the target or fewer. Hints are free (they don't cost stars), so students use them when stuck.

**Random levels:** from Stage 4 on, some levels move logs or flowers each run and must pass on **3 random layouts**. This stops students hard-coding hops and makes the sensor necessary.

---

## Skills Progression

Each stage prepares students for one or more AIDriver challenges. Every stage ends with a **"Fix the Frog"** level: a broken program is preloaded and students trace it with step mode to find the logic bug (Challenge 0 skills).

| Stage | Skill | New blocks | Prepares for |
|---|---|---|---|
| 1 | Sequencing | hop, turn left/right | Challenge 1 |
| 2 | Loops | repeat N times, repeat forever | Challenges 1, 2, 4 |
| 3 | Variables & maths | set/change variable, number, + − × ÷, croak | Challenge 2 |
| 4 | Sensing & conditions | look ahead, compare, repeat while | Challenge 3 |
| 5 | Decisions | if / if-else, and / or / not | Challenge 5 |
| 6 | Functions | define / call function, kick legs, wait, stop | Challenge 5 |
| 7 | Algorithms | (no new blocks) | Challenge 6 |

### Level list (draft, 22 levels)

**Stage 1: Sequencing**
1. *First Hop*: hop 3 pads to the flower. Order of steps matters.
2. *Round the Corner*: one turn needed.
3. *Zig-Zag*: 6–8 steps. Plan the whole path before running it.
4. *Fix the Frog: Log in the Way*: a log blocks the path, so the frog must go round it. The starter turns too early and bonks into the log; one hop is missing.

**Stage 2: Loops**
5. *Long Log Bridge*: 8 pads, block limit 3. Introduces **repeat N times**.
6. *Pond Square*: `repeat 4 [hop, hop, hop, turn right]`. The same pattern as Challenge 4's square.
7. *Stairs*: a loop with several steps inside.
8. *Keep Hopping*: **repeat forever**. The level ends at the flower; the Python view notes that `while True:` never stops on its own on the real robot.
9. *Fix the Frog*: the loop repeats one time too many and the frog splashes.

**Stage 3: Variables & maths**
10. *Fly Counter*: count flies in a variable and croak the total (`fly_count = fly_count + 1`).
11. *Long Jumps*: gaps between pads; `long jump (n)` uses `hop_time * n`.
12. *Snail Shell*: a spiral whose sides grow by one pad; `side = side + 1` inside a loop, used as the inner repeat's count. (Built instead of *Growing Gaps*, whose block limit couldn't force the use of a variable.)
13. *Fix the Frog: Forgetful Snail*: the variable is reset inside the loop instead of before it.

**Stage 4: Sensing & conditions** (random layouts start here)
14. *How Far?*: look ahead and croak the distance. Sensor values are numbers in mm.
15. *Stop at the Log*: `repeat while distance > 300: hop`. The log moves each run. This is Challenge 3's pattern.
16. *Misty Morning*: the eyes return `-1` at first, so `repeat while distance == -1: wait`. This is the sensor-ready check from Challenges 0 and 3.
17. *Fix the Frog*: `<` used where `>` was meant.

**Stage 5: Decisions**
18. *Dodge*: forever: `if log ahead: turn, else: hop`. Random logs.
19. *Misty Logs*: `if distance != -1 and distance < 300`. The exact Challenge 5 condition. Mist pads sit on straight stretches; a frog that turns on `-1` spins or splashes.

**Stage 6: Functions**
20. *What's in a Hop?*: low-level blocks appear (kick legs, wait, stop = `drive_forward`, `hold_state`, `brake`). Students build their own `hop` function from the same three lines every hop block wrote, so they see why functions are useful. Same shape as the functions in Challenge 5's starter code.

**Stage 7: Algorithms** (only a forward sensor)
21. *Find the Way*: a corridor with unknown turns. Turn to look, decide, repeat.
22. *Eat Every Fly*: visit every pad of a maze, mirroring Challenge 6's "move over all tiles". Must pass on 3 random mazes.

---

## Blocks → AIDriver Python

The generated program always begins with the AIDriver setup and the speed and time settings the blocks use. Each move block writes the AIDriver calls in full (no helper functions), so the Python is the code students will write for the robot. A "show setup" toggle collapses the header so early students focus on their own logic.

```python
from aidriver import AIDriver, hold_state

import aidriver

aidriver.DEBUG_AIDRIVER = True
my_robot = AIDriver()

wheel_speed = 200
hop_time = 1        # Time to move one pad (300 mm)
turn_speed = 200
turn_time = 0.5     # Time for a 90 degree turn

# hop
my_robot.drive_forward(wheel_speed, wheel_speed)
hold_state(hop_time)
my_robot.brake()
# turn left
my_robot.rotate_left(turn_speed)
hold_state(turn_time)
my_robot.brake()
```

| Block | Generated Python |
|---|---|
| hop | `my_robot.drive_forward(wheel_speed, wheel_speed)` / `hold_state(hop_time)` / `my_robot.brake()` |
| turn left / right | `my_robot.rotate_left(turn_speed)` (or `rotate_right`) / `hold_state(turn_time)` / `my_robot.brake()` |
| long jump (n) | `my_robot.drive_forward(wheel_speed, wheel_speed)` / `hold_state(hop_time * n)` / `my_robot.brake()` |
| look ahead | `my_robot.read_distance()` |
| croak (text) | `print("...")` |
| wait (s) | `hold_state(s)` |
| repeat N times | `my_counter = 0` / `while my_counter < N:` … `my_counter = my_counter + 1` (our counter style, not `for`) |
| repeat forever | `while True:` |
| repeat while (condition) | `while condition:` |
| if / if-else | `if …:` / `else:` |
| set / change variable | `name = value` / `name = name + 1` |
| define / call function | `def name():` / `name()` |
| kick legs (r, l), stop | `my_robot.drive_forward(r, l)`, `my_robot.brake()` |

**Linking blocks and lines:** the generator records which Python lines each block produced. Selecting a block highlights its lines. During step mode, the running block and its Python lines highlight together.

---

## How it fits the app

### New page and files

| File | Purpose |
|---|---|
| `app/frog.html` | New page alongside `simulator.html` and `log-viewer.html`; linked from the simulator menu |
| `app/css/frog.css` | Page layout: level bar, blocks, pond, Python panel |
| `app/js/frog/ast.js` | The program tree that blocks become, and builders for solutions and starters |
| `app/js/frog/levels.js` | Level definitions: grid, start, goal, allowed blocks, block limit, random rules, reference solution, hints |
| `app/js/frog/blocks.js` | Blockly block definitions and toolbox per level |
| `app/js/frog/pond.js` | Game rules: frog state, moves, collisions, sensor, win/lose; no DOM |
| `app/js/frog/interpreter.js` | Runs the block tree as a JS generator (`function*`) that yields one action at a time, for animation, step mode and the step limit |
| `app/js/frog/python-generator.js` | Blocks → AIDriver Python plus the line map |
| `app/js/frog/renderer.js` | Draws and animates the pond (SVG). All art is original and drawn in code, not image files |
| `app/js/frog/progress.js` | Stars, unlocked levels, saved workspaces (localStorage, `frog_level_<id>` keys) |
| `app/js/frog/frog-app.js` | Wires it all together |

### Layout

```
┌──────────────────────────────────────────────────────────────┐
│ Stage 2 · Level 6 "Pond Square"   ★★☆   ◄ Prev   Next ►  Hint │
├──────────────────────┬─────────────────────┬─────────────────┤
│  Block toolbox +     │    Pond (animated)  │ AIDriver Python │
│  workspace           │                     │ (read-only ACE, │
│                      │  ▶ Run  ⏭ Step  ⟲   │  lines linked)  │
└──────────────────────┴─────────────────────┴─────────────────┘
```

Reuse the draggable gutters from [layout.js](app/js/layout.js) and a read-only ACE instance (same theme as the main editor) for the Python panel.

### Libraries

- **Blockly** from jsDelivr, pinned to a version like ACE in `simulator.html`, and loaded only on `frog.html`.
- No new build step. Plain script tags, matching the rest of the app.

---

## Testing

- **Pond rules** (`frog-pond.test.js`): moves, splash, bonk, sensor distances, mist, step limit.
- **Every level is solvable**: run each level's reference solution through the interpreter on several random seeds and check it wins within the block limit.
- **Python generator snapshots**: fixed workspaces → expected Python.
- **Generated Python is valid AIDriver code**: every reference solution's Python passes `Validator.validate` with no errors and runs in Skulpt with the AIDriver stub, reusing the real-runtime test helpers.
- **Same logic** (stretch goal): for sensor-free levels, check that the frog's action sequence matches the AIDriver stub's command queue (hop ↔ drive_forward + brake, turn ↔ rotate + brake).
- Lint and HTMLHint pass, as for the existing pages.

---

## Docs updates

- Replace the Blockly Games links in [Challenge_1.md](docs/Challenge_1.md), [Challenge_2.md](docs/Challenge_2.md), [Challenge_4.md](docs/Challenge_4.md), [Challenge_5.md](docs/Challenge_5.md) and [Challenge_6.md](docs/Challenge_6.md) with links to the matching Frog Hop stage.
- Add a Frog Hop stage to [Challenge_3.md](docs/Challenge_3.md), which currently has no block activity.
- Fixes the existing bug in Challenge 6, which says "Level 10" but links to level 7.

---

## Delivery phases

| Phase | Work | Estimate |
|---|---|---|
| 1. Core | Pond rules, renderer, interpreter, Stage 1 blocks and levels, run/step/reset | 3 days |
| 2. Python view | Generator, setup header, line map, linked highlighting | 2 days |
| 3. Logic stages | Stages 2–5: loops, variables, sensor, decisions, random layouts | 3 days |
| 4. Advanced stages | Stage 6 functions, Stage 7 algorithms, all "Fix the Frog" levels | 3 days |
| 5. Finish | Progress and stars, hints, accessibility (keyboard, colour-blind-safe tiles, reduced motion), docs links, tests | 2–3 days |
| **Total** | | **about 2.5–3 weeks** |

Phases 1 and 2 give a usable vertical slice (Stage 1 with the Python view) to try with a class before building the rest.

---

## Open questions

Built with these defaults; each is easy to change.

1. **Character:** a frog, unnamed.
2. **Year group / reading level:** hints and notes are written for lower secondary. Not yet checked with a class.
3. **Setup code:** a "Show setup" switch. Off for Stages 1–5, where the panel starts `# (robot setup hidden)`; on from Stage 6. Copy always copies the full program.
4. **Unlocking:** all levels are open, so the docs can link straight to a stage. Stars show progress.
5. **Teacher view:** not built. Progress is only in the student's browser.
6. **Send to simulator:** not built. Students can use Copy and paste into the simulator.
