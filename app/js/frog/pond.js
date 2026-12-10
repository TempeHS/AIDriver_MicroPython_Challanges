/**
 * Frog Hop - pond rules (no DOM)
 *
 * A level layout is an array of strings, one character per tile:
 *   ~ water     o lily pad    # log        F flower (goal pad)
 *   * fly pad   S start pad   Z start pad that is also the flower
 *   m mist pad (the frog's eyes read -1 while it stands here)
 * Outside the grid are reeds, which block like logs.
 *
 * Every action returns an array of events for the renderer. After an action,
 * `status` is "playing", "won" or "lost", with `message` explaining why.
 */

const FrogPond = (function () {
  "use strict";

  const PAD_MM = 300; // One pad = 300 mm, like a robot moving one tile
  const HOP_TIME = 1; // Seconds of kicking per pad (hop_time in the Python)
  const DIRS = ["N", "E", "S", "W"];
  const STEP = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };

  /**
   * @param {object} level Level definition (see levels.js).
   * @param {number} [layoutIndex=0] Which of the level's layouts to use.
   */
  function Pond(level, layoutIndex = 0) {
    const rows = level.layouts[layoutIndex];
    this.level = level;
    this.layoutIndex = layoutIndex;
    this.width = Math.max(...rows.map((r) => r.length));
    this.height = rows.length;
    this.tiles = [];
    this.flies = new Set();
    this.flower = null;
    this.frog = null;

    rows.forEach((row, y) => {
      const line = [];
      for (let x = 0; x < this.width; x++) {
        const ch = row[x] || "~";
        let tile = "pad";
        if (ch === "~") tile = "water";
        else if (ch === "#") tile = "log";
        else if (ch === "m") tile = "mist";
        if (ch === "*") this.flies.add(`${x},${y}`);
        if (ch === "F" || ch === "Z") this.flower = { x, y };
        if (ch === "S" || ch === "Z") {
          this.frog = { x, y, dir: DIRS.indexOf(level.dir || "N") };
        }
        line.push(tile);
      }
      this.tiles.push(line);
    });

    if (!this.frog) throw new Error(`Level ${level.id} layout ${layoutIndex} has no start (S or Z)`);

    this.totalFlies = this.flies.size;
    this.eaten = 0;
    this.moving = false;
    this.travel = 0;
    this.mistLeft = level.mist || 0;
    this.croaks = [];
    this.actions = []; // One entry per action block, for comparing with robot commands
    this.status = "playing";
    this.message = "";
  }

  Pond.PAD_MM = PAD_MM;
  Pond.HOP_TIME = HOP_TIME;
  Pond.DIRS = DIRS;

  Pond.prototype.tileAt = function (x, y) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return "reeds";
    return this.tiles[y][x];
  };

  Pond.prototype.ahead = function (n = 1) {
    const [dx, dy] = STEP[DIRS[this.frog.dir]];
    return { x: this.frog.x + dx * n, y: this.frog.y + dy * n };
  };

  Pond.prototype.onFlower = function () {
    return !!this.flower && this.frog.x === this.flower.x && this.frog.y === this.flower.y;
  };

  Pond.prototype.fliesLeft = function () {
    return this.flies.size;
  };

  Pond.prototype.isOver = function () {
    return this.status !== "playing";
  };

  Pond.prototype.lose = function (message) {
    if (this.status === "playing") {
      this.status = "lost";
      this.message = message;
    }
  };

  Pond.prototype.win = function (message) {
    if (this.status === "playing") {
      this.status = "won";
      this.message = message;
    }
  };

  /** Are the level's goal conditions met right now (ignoring croaks)? */
  Pond.prototype.goalReached = function () {
    const goal = this.level.goal;
    if (goal.flower && !this.onFlower()) return false;
    if (goal.allFlies && this.fliesLeft() > 0) return false;
    return true;
  };

  /** For "reach" goals the level ends the moment the goal is reached. */
  Pond.prototype.checkReach = function () {
    if (this.level.goal.type === "reach" && this.goalReached()) {
      this.win(this.level.goal.flower ? "The frog reached the flower!" : "The frog ate every fly!");
    }
  };

  /**
   * Move the frog `pads` tiles forward in one jump (1 = an ordinary hop).
   * Logs and reeds in the way stop the frog; water under the landing pad
   * means a splash.
   * @param {number} [pads=1]
   * @param {boolean} [log=true] Record it in `actions` (false when kicking legs move the frog)
   * @returns {Array<object>} Events.
   */
  Pond.prototype.jump = function (pads = 1, log = true) {
    if (this.isOver()) return [];
    const from = { x: this.frog.x, y: this.frog.y };
    const type = pads === 1 ? "hop" : "jump";
    if (log) this.actions.push(type === "hop" ? "hop" : `jump ${pads}`);

    // Anything solid on the way (or on the landing tile) is a bonk
    for (let i = 1; i <= pads; i++) {
      const spot = this.ahead(i);
      const tile = this.tileAt(spot.x, spot.y);
      if (tile === "log" || tile === "reeds") {
        const what = tile === "log" ? "a log" : "the reeds at the edge of the pond";
        this.lose(`Bonk! The frog hopped into ${what}.`);
        return [{ type, from, to: from, toward: spot, outcome: "bonk" }];
      }
    }

    const to = this.ahead(pads);
    this.frog.x = to.x;
    this.frog.y = to.y;

    if (this.tileAt(to.x, to.y) === "water") {
      const wasOnFlower = this.flower && from.x === this.flower.x && from.y === this.flower.y;
      this.lose(
        wasOnFlower
          ? "Splash! The frog hopped past the flower into the water. It needs to stop on the flower."
          : "Splash! The frog landed in the water.",
      );
      return [{ type, from, to, outcome: "splash" }];
    }

    const key = `${to.x},${to.y}`;
    const ate = this.flies.delete(key);
    if (ate) this.eaten++;
    const events = [{ type, from, to, outcome: "land", ate }];
    this.checkReach();
    return events;
  };

  Pond.prototype.hop = function () {
    return this.jump(1);
  };

  /**
   * Turn 90 degrees on the spot.
   * @param {"left"|"right"} dir
   */
  Pond.prototype.turn = function (dir) {
    if (this.isOver()) return [];
    const from = this.frog.dir;
    this.frog.dir = (from + (dir === "left" ? 3 : 1)) % 4;
    this.moving = false;
    this.travel = 0;
    this.actions.push(`turn ${dir}`);
    return [{ type: "turn", dir, from, to: this.frog.dir }];
  };

  /** Distance to the first log or reeds ahead, ignoring mist. */
  Pond.prototype.trueDistance = function () {
    let gap = 0;
    for (;;) {
      const spot = this.ahead(gap + 1);
      const tile = this.tileAt(spot.x, spot.y);
      if (tile === "log" || tile === "reeds") break;
      gap++;
    }
    // From the middle of the frog's pad to the face of the obstacle
    return PAD_MM / 2 + gap * PAD_MM;
  };

  /**
   * Look straight ahead, like the robot's ultrasonic sensor. Returns the
   * distance in mm, or -1 when mist stops the eyes from working.
   * @returns {{value: number, events: Array<object>}}
   */
  Pond.prototype.look = function () {
    if (this.isOver()) return { value: -1, events: [] };
    let value;
    let reason = null;
    if (this.mistLeft > 0) {
      this.mistLeft--;
      value = -1;
      reason = "morning mist";
    } else if (this.tileAt(this.frog.x, this.frog.y) === "mist") {
      value = -1;
      reason = "mist";
    } else {
      value = this.trueDistance();
    }
    this.actions.push("look");
    return {
      value,
      events: [{ type: "look", value, reason, distance: this.trueDistance(), mistLeft: this.mistLeft }],
    };
  };

  /** Croak a message (print in Python). */
  Pond.prototype.croak = function (value) {
    if (this.isOver()) return [];
    this.croaks.push(value);
    this.actions.push("croak");
    return [{ type: "croak", value }];
  };

  /**
   * Start kicking legs (drive_forward). The frog moves while time passes.
   * @param {number} right Right leg speed (0-255).
   * @param {number} left Left leg speed (0-255).
   */
  Pond.prototype.kick = function (right, left) {
    if (this.isOver()) return [];
    this.moving = right > 0 && left > 0;
    this.actions.push("kick");
    return [{ type: "kick", right, left }];
  };

  /**
   * Let time pass (hold_state). A kicking frog moves one pad per HOP_TIME.
   * @param {number} seconds
   */
  Pond.prototype.wait = function (seconds) {
    if (this.isOver()) return [];
    const events = [{ type: "wait", seconds, moving: this.moving }];
    this.actions.push("wait");
    if (this.moving && seconds > 0) {
      this.travel += seconds / HOP_TIME;
      while (this.travel >= 1 - 1e-9 && !this.isOver()) {
        this.travel -= 1;
        events.push(...this.jump(1, false));
      }
    }
    return events;
  };

  /** Stop kicking (brake). */
  Pond.prototype.stop = function () {
    if (this.isOver()) return [];
    this.moving = false;
    this.travel = 0;
    this.actions.push("stop");
    return [{ type: "stop" }];
  };

  /** End the run because the program took too many steps. */
  Pond.prototype.tired = function () {
    this.lose(
      "The frog got tired: the program took too many steps. Is there a loop that never ends?",
    );
  };

  /**
   * The program has finished: decide win or lose for goals checked at the end.
   * @returns {void}
   */
  Pond.prototype.finish = function () {
    if (this.isOver()) return;
    const goal = this.level.goal;

    if (this.moving) {
      this.lose("The program ended with the frog's legs still kicking. Add a stop block.");
      return;
    }
    if (goal.flower && !this.onFlower()) {
      this.lose(
        goal.type === "end"
          ? "The program finished, but the frog isn't on the flower."
          : "The program finished before the frog reached the flower.",
      );
      return;
    }
    if (goal.allFlies && this.fliesLeft() > 0) {
      const n = this.fliesLeft();
      this.lose(`The program finished with ${n} ${n === 1 ? "fly" : "flies"} left to eat.`);
      return;
    }
    if (goal.croak) {
      const expected = goal.croak === "flies" ? this.eaten : this.trueDistance();
      const label = goal.croak === "flies" ? "the number of flies eaten" : "the distance ahead";
      if (this.croaks.length === 0) {
        this.lose(`The frog never croaked. It should croak ${label} (${expected}).`);
        return;
      }
      const last = this.croaks[this.croaks.length - 1];
      if (Number(last) !== expected) {
        this.lose(`The frog croaked "${last}", but ${label} is ${expected}.`);
        return;
      }
    }
    if (goal.type === "reach") {
      // Reach goals win the moment they happen, so getting here means a miss
      this.lose("The program finished before the frog reached its goal.");
      return;
    }
    // Say what went right (the card's title already says "Level complete!")
    let message = "The frog did everything it needed to.";
    if (goal.flower) message = "The frog stopped on the flower!";
    else if (goal.croak === "flies") message = `The frog ate every fly and croaked the right count: ${this.eaten}.`;
    else if (goal.croak === "distance") message = `The frog croaked the right distance: ${this.trueDistance()} mm.`;
    this.win(message);
  };

  /** Plain summary of where things are, for the renderer. */
  Pond.prototype.snapshot = function () {
    return {
      width: this.width,
      height: this.height,
      tiles: this.tiles.map((r) => r.slice()),
      flies: Array.from(this.flies),
      flower: this.flower,
      frog: { ...this.frog },
      mistLeft: this.mistLeft,
    };
  };

  return Pond;
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = FrogPond;
}
