# AIDriver Simulator

A browser-based robot simulator for the AIDriver MicroPython Challenges. This web application allows students to practice coding robot control algorithms without needing physical hardware.

## Features

- **ACE Python Editor** - Syntax highlighting, auto-indentation, and error marking
- **8 Progressive Challenges** - From basic motor control to maze navigation
- **Real-time Simulation** - See your robot move in a 2000×2000mm virtual arena
- **Strict Validation** - Ensures code uses only the AIDriver library
- **Ultrasonic Sensor Simulation** - Distance readings update in real-time
- **Gamepad Control** - Challenge 7 uses on-screen/keyboard controls
- **5 Pre-built Mazes** - For Challenge 6 maze navigation practice
- **Upload to Robot** - Connect a robot over USB (Chrome/Edge), upload the editor code to `main.py`, run it, view its event logs and stop it
- **Frog Hop block coding** - 22 block puzzles (`frog.html`) that teach the logic for each challenge and show it as AIDriver Python

![The AIDriver Simulator with its parts labelled](../docs/images/simulator_ui_labelled.png)

## Challenges

| Challenge | Title                    | Description                                |
| --------- | ------------------------ | ------------------------------------------ |
| 0         | Fix the Code             | Debug syntax errors in provided code       |
| 1         | Drive in a Straight Line | Balance motor speeds for straight driving  |
| 2         | Drive a Circle           | Use differential drive for circular motion |
| 3         | Detect and Stop          | Use ultrasonic sensor to stop near wall    |
| 4         | U-Turn                   | Drive, detect wall, turn 180°, return      |
| 5         | Figure 8                 | Complex path with alternating turns        |
| 6         | Maze Navigation          | Autonomous maze solving                    |
| 7         | Gamepad Control          | Manual driving practice                    |

## Frog Hop (block coding)

`frog.html` is a set of block-coding puzzles: students guide a frog across lily pads, and the Python panel shows the same logic as AIDriver code: `my_robot.drive_forward`, `hold_state`, `my_robot.brake`, counter `while` loops. The frog can only look straight ahead, like the robot's ultrasonic sensor, and 1 pad = 300 mm.

| Stage | Skill                | Levels | Prepares for     |
| ----- | -------------------- | ------ | ---------------- |
| 1     | Sequencing           | 1-4    | Challenge 1      |
| 2     | Loops                | 5-9    | Challenges 1, 2, 4 |
| 3     | Variables & maths    | 10-13  | Challenge 2      |
| 4     | Sensing & conditions | 14-17  | Challenge 3      |
| 5     | Decisions            | 18-19  | Challenge 5      |
| 6     | Functions            | 20     | Challenge 5      |
| 7     | Algorithms           | 21-22  | Challenge 6      |

- Open a level with `frog.html?level=12` or a stage with `frog.html?stage=4` (the challenge docs link to stages).
- Levels with several ponds must be solved on all of them, so hard-coded hops don't pass.
- Only the level's own blocks: anything pasted in that isn't in the level's left panel (for example from another level) is removed at once, and a program holding such a block won't run (`FrogBlocks.disallowedBlocks`).
- Must use: from Stage 2 on, each level lists the structures its program must contain (`requires` in levels.js, for example `repeat forever`). Reaching the flower without them doesn't complete the level.
- Stars: ★ the frog wins, ★★ within 2 blocks of the level's target, ★★★ at the target or fewer. Hints never cost stars. Stars and blocks are saved in the browser (localStorage).
- Levels are defined in `js/frog/levels.js`; tests check every level's reference solution wins on every pond and that its Python is valid and runs in the simulator.

## AIDriver API (Simulated)

The simulator implements these AIDriver methods:

```python
from aidriver import AIDriver, hold_state

robot = AIDriver()

# Motor control
robot.drive_forward(right_speed, left_speed)  # 0-255
robot.drive_backward(right_speed, left_speed)
robot.rotate_left(turn_speed)
robot.rotate_right(turn_speed)
robot.brake()

# Sensors
distance = robot.read_distance()  # mm, -1 for out of range
moving = robot.is_moving()  # True/False
speeds = robot.get_motor_speeds()  # (right, left)

# Timing
hold_state(seconds)  # Wait without blocking
```

## Local Development

Simply open `index.html` in a modern web browser. No server required!

For development with live reload:

```bash
# Using Python's built-in server
python -m http.server 8000

# Or with Node.js
npx serve .
```

Then open http://localhost:8000

## Deployment to GitHub Pages

1. Push the `app/` directory to your repository
2. Go to repository Settings → Pages
3. Set Source to "Deploy from a branch"
4. Select `main` branch and `/app` folder (or root if app is at root)
5. Save and wait for deployment

Or use GitHub Actions for automatic deployment.

## File Structure

```
app/
├── index.html          # Landing page
├── simulator.html      # Editor, simulator and Robot toolbar
├── docs.html           # Challenge documentation viewer
├── log-viewer.html     # Robot event log tab (opened by the Logs button)
├── frog.html           # Frog Hop block-coding puzzles
├── README.md           # This file
├── css/
│   ├── style.css       # Custom styles
│   └── frog.css        # Frog Hop page
├── js/
│   ├── app.js          # Main application
│   ├── editor.js       # ACE Editor module
│   ├── simulator.js    # Physics engine
│   ├── python-runner.js # Skulpt integration
│   ├── aidriver-stub.js # AIDriver mock for Skulpt
│   ├── debug-panel.js  # Console output
│   ├── validator.js    # Code validation
│   ├── challenges.js   # Challenge definitions
│   ├── mazes.js        # Maze definitions
│   ├── gamepad.js      # Gamepad controller
│   ├── logger.js       # Session logging
│   ├── serial-link.js  # Web Serial transport (Robot toolbar)
│   ├── micropython-board.js # Raw REPL protocol, upload and file reads
│   ├── robot-connection.js  # Robot toolbar controller
│   ├── log-viewer.js   # Robot log rendering
│   └── frog/           # Frog Hop
│       ├── ast.js      # Program tree and builders
│       ├── pond.js     # Pond rules (no DOM)
│       ├── interpreter.js # Runs programs step by step
│       ├── python-generator.js # Blocks -> AIDriver Python + line map
│       ├── levels.js   # The 22 levels
│       ├── blocks.js   # Blockly blocks, toolboxes, conversion
│       ├── renderer.js # SVG pond and animation
│       ├── progress.js # Stars and saved blocks
│       └── frog-app.js # Page controller
└── assets/
    └── robot.svg       # Robot sprite
```

## Dependencies

- Bootstrap 5.3 - UI framework
- Bootstrap Icons - Icon library
- ACE Editor - Code editor
- Skulpt - Python interpreter (stored in `vendor/skulpt/`)
- Blockly - Block editor (Frog Hop page only)

Everything except Skulpt is loaded from CDN - no npm install required to run the app!

## Browser Support

- Chrome 80+
- Firefox 75+
- Safari 13+
- Edge 80+

## License

Part of the AIDriver MicroPython Challenges project.
