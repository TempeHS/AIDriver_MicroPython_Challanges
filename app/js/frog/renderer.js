/**
 * Frog Hop - pond renderer
 *
 * Draws a FrogPond as SVG and animates the interpreter's events. All the art
 * is drawn here (no image files), so it scales to any size. Tiles differ in
 * shape as well as colour: round pads, long logs, petals, wavy water.
 */

const FrogRenderer = (function () {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";
  const T = 64; // Tile size in SVG units
  const MARGIN = 22; // Reed bank around the pond
  const DIR_NAMES = ["north", "east", "south", "west"];
  const PAUSE = 180; // ms between moves at Normal speed

  function el(name, attrs = {}, parent = null) {
    const node = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (parent) parent.appendChild(node);
    return node;
  }

  const centre = (x, y) => [x * T + T / 2, y * T + T / 2];

  // ---------- Frog legs ----------
  // Right-hand legs as points for "M hip Q control knee Q control foot" (the
  // left legs are mirrored). The frog faces north, so "back" is +y.
  const LEG_POSES = {
    backRest: [12, 8, 26, 10, 28, 24, 22, 26, 18, 20],
    backCrouch: [12, 8, 24, 6, 24, 18, 18, 20, 15, 15], // folded tight before take-off
    backKick: [12, 8, 20, 20, 17, 34, 21, 40, 15, 42], // pushed straight out behind
    frontRest: [10, -8, 20, -10, 22, -18],
    frontReach: [10, -8, 15, -18, 13, -29], // stretched forward to land
  };
  const lerpPoints = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const smooth = (k) => k * k * (3 - 2 * k);
  const phase = (t, from, to) => smooth(Math.min(1, Math.max(0, (t - from) / (to - from))));

  /** Path for a leg from its points; side is 1 (right) or -1 (left). */
  function legPath(p, side) {
    const x = (i) => p[i] * side;
    let d = `M${x(0)} ${p[1]} Q${x(2)} ${p[3]} ${x(4)} ${p[5]}`;
    if (p.length > 6) d += ` Q${x(6)} ${p[7]} ${x(8)} ${p[9]}`;
    return d;
  }

  /**
   * Leg pose through a jump (t from 0 to 1): crouch, kick out behind while the
   * front legs reach forward, then fold back in to land.
   * @returns {{back: number, front: number}} back: -1 crouched … 0 rest … 1 kicked; front: 0 rest … 1 reaching
   */
  function jumpPose(t) {
    let back;
    if (t < 0.15) back = -phase(t, 0, 0.15);
    else if (t < 0.35) back = -1 + 2 * phase(t, 0.15, 0.35);
    else back = 1 - phase(t, 0.7, 1);
    const front = phase(t, 0.25, 0.55) - phase(t, 0.85, 1);
    return { back, front };
  }
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const frame = (fn) =>
    typeof requestAnimationFrame === "function" ? requestAnimationFrame(fn) : setTimeout(() => fn(Date.now()), 16);
  const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

  /** Animate t from 0 to 1 over `ms`. */
  function tween(ms, fn) {
    if (ms <= 0) {
      fn(1);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const start = now();
      const step = () => {
        const t = Math.min(1, (now() - start) / ms);
        fn(t);
        if (t < 1) frame(step);
        else resolve();
      };
      frame(step);
    });
  }

  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  /**
   * @param {HTMLElement} container Element the SVG fills.
   */
  function Renderer(container) {
    this.container = container;
    this.speed = 1;
    this.reducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.svg = null;
  }

  /** Animation length in ms, scaled by speed and reduced-motion. */
  Renderer.prototype.ms = function (base) {
    return (base / this.speed) * (this.reducedMotion ? 0.3 : 1);
  };

  Renderer.prototype.setSpeed = function (speed) {
    this.speed = speed;
  };

  /**
   * Draw the pond from scratch.
   * @param {FrogPond} pond
   */
  Renderer.prototype.draw = function (pond) {
    this.pond = pond;
    const w = pond.width * T;
    const h = pond.height * T;
    this.container.innerHTML = "";

    const svg = el("svg", {
      viewBox: `${-MARGIN} ${-MARGIN} ${w + 2 * MARGIN} ${h + 2 * MARGIN}`,
      preserveAspectRatio: "xMidYMid meet",
      role: "img",
      class: "frog-pond-svg",
    });
    this.svg = svg;

    // Reed bank and water
    el("rect", { x: -MARGIN, y: -MARGIN, width: w + 2 * MARGIN, height: h + 2 * MARGIN, rx: 18, class: "bank" }, svg);
    this.drawReeds(svg, w, h);
    el("rect", { x: 0, y: 0, width: w, height: h, rx: 6, class: "water" }, svg);

    const tiles = el("g", { class: "tiles" }, svg);
    for (let y = 0; y < pond.height; y++) {
      for (let x = 0; x < pond.width; x++) {
        const tile = pond.tiles[y][x];
        if (tile === "water") this.drawWaves(tiles, x, y);
        else if (tile === "log") this.drawLog(tiles, x, y);
        else this.drawPad(tiles, x, y, tile === "mist");
      }
    }
    if (pond.flower) this.drawFlower(tiles, pond.flower.x, pond.flower.y);

    this.fliesLayer = el("g", { class: "flies" }, svg);
    this.flyNodes = new Map();
    pond.flies.forEach((key) => {
      const [x, y] = key.split(",").map(Number);
      this.flyNodes.set(key, this.drawFly(this.fliesLayer, x, y));
    });

    // Morning mist covers the whole pond until it lifts
    this.mistLayer = null;
    if (pond.level.mist) {
      this.mistLayer = el("g", { class: "morning-mist" }, svg);
      el("rect", { x: 0, y: 0, width: w, height: h, rx: 6 }, this.mistLayer);
      this.updateMist(pond.mistLeft);
    }

    this.frogNode = this.drawFrog(svg);
    this.fxLayer = el("g", { class: "fx" }, svg);

    const [fx, fy] = centre(pond.frog.x, pond.frog.y);
    this.frogState = { x: fx, y: fy, angle: pond.frog.dir * 90, scale: 1, opacity: 1 };
    this.applyFrog();

    this.container.appendChild(svg);
    this.describe();
  };

  Renderer.prototype.drawReeds = function (svg, w, h) {
    const g = el("g", { class: "reeds" }, svg);
    const reed = (x, y) => el("path", { d: `M${x} ${y} q 3 -9 1 -16 M${x + 5} ${y} q -2 -7 2 -12` }, g);
    for (let x = -10; x < w + 10; x += 22) {
      reed(x, -4);
      reed(x + 8, h + 16);
    }
    for (let y = 10; y < h; y += 26) {
      reed(-16, y);
      reed(w + 8, y);
    }
  };

  Renderer.prototype.drawWaves = function (g, x, y) {
    const [cx, cy] = centre(x, y);
    const off = ((x * 7 + y * 13) % 5) - 2;
    el("path", { class: "wave", d: `M${cx - 18} ${cy + off} q 6 -6 12 0 t 12 0 t 12 0` }, g);
    el("path", { class: "wave", d: `M${cx - 10} ${cy + 16 - off} q 5 -5 10 0 t 10 0` }, g);
  };

  Renderer.prototype.drawPad = function (g, x, y, misty) {
    const [cx, cy] = centre(x, y);
    const r = T * 0.42;
    // Lily pad: a circle with a notch cut out
    const a1 = (-100 * Math.PI) / 180;
    const a2 = (-60 * Math.PI) / 180;
    const p1 = [cx + r * Math.cos(a1), cy + r * Math.sin(a1)];
    const p2 = [cx + r * Math.cos(a2), cy + r * Math.sin(a2)];
    const pad = el("g", { class: "pad" }, g);
    el("path", { d: `M${cx} ${cy} L${p2[0]} ${p2[1]} A${r} ${r} 0 1 1 ${p1[0]} ${p1[1]} Z` }, pad);
    el("path", { class: "vein", d: `M${cx} ${cy} l ${r * 0.6} ${r * 0.3} M${cx} ${cy} l ${-r * 0.6} ${r * 0.3} M${cx} ${cy} l 0 ${r * 0.7}` }, pad);
    if (misty) {
      const cloud = el("g", { class: "mist-cloud" }, g);
      [[-10, 4, 12], [4, -2, 14], [14, 6, 10], [0, 10, 11]].forEach(([dx, dy, rr]) =>
        el("circle", { cx: cx + dx, cy: cy + dy, r: rr }, cloud),
      );
    }
  };

  Renderer.prototype.drawLog = function (g, x, y) {
    const [cx, cy] = centre(x, y);
    const log = el("g", { class: "log" }, g);
    el("rect", { x: cx - T * 0.45, y: cy - T * 0.26, width: T * 0.9, height: T * 0.52, rx: 12 }, log);
    el("path", { class: "grain", d: `M${cx - 18} ${cy - 6} h 22 M${cx - 8} ${cy + 7} h 20` }, log);
    el("ellipse", { class: "end", cx: cx + T * 0.36, cy, rx: 8, ry: T * 0.24 }, log);
    el("ellipse", { class: "ring", cx: cx + T * 0.36, cy, rx: 4, ry: T * 0.12 }, log);
  };

  Renderer.prototype.drawFlower = function (g, x, y) {
    const [cx, cy] = centre(x, y);
    const f = el("g", { class: "flower" }, g);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      el("ellipse", {
        cx: cx + Math.cos(a) * 10,
        cy: cy + Math.sin(a) * 10,
        rx: 9,
        ry: 6,
        transform: `rotate(${i * 60} ${cx + Math.cos(a) * 10} ${cy + Math.sin(a) * 10})`,
      }, f);
    }
    el("circle", { class: "centre", cx, cy, r: 6 }, f);
  };

  Renderer.prototype.drawFly = function (g, x, y) {
    const [cx, cy] = centre(x, y);
    const fly = el("g", { class: "fly", transform: `translate(${cx + 12} ${cy - 12})` }, g);
    const inner = el("g", { class: "fly-hover" }, fly);
    el("ellipse", { class: "wing", cx: -5, cy: -4, rx: 6, ry: 4 }, inner);
    el("ellipse", { class: "wing", cx: 5, cy: -4, rx: 6, ry: 4 }, inner);
    el("ellipse", { class: "body", cx: 0, cy: 0, rx: 4, ry: 6 }, inner);
    return fly;
  };

  /** The frog, drawn facing north around (0, 0). */
  Renderer.prototype.drawFrog = function (svg) {
    const frog = el("g", { class: "frog" }, svg);
    const body = el("g", { class: "frog-body" }, frog);
    const legs = el("g", { class: "legs" }, body);
    this.legNodes = {
      backLeft: el("path", {}, legs),
      backRight: el("path", {}, legs),
      frontLeft: el("path", {}, legs),
      frontRight: el("path", {}, legs),
    };
    this.setLegs(0, 0);
    el("ellipse", { class: "skin", cx: 0, cy: 2, rx: 15, ry: 18 }, body);
    el("circle", { class: "spot", cx: -5, cy: 8, r: 2.5 }, body);
    el("circle", { class: "spot", cx: 6, cy: 4, r: 2 }, body);
    el("circle", { class: "eye", cx: -8, cy: -13, r: 6 }, body);
    el("circle", { class: "eye", cx: 8, cy: -13, r: 6 }, body);
    el("circle", { class: "pupil", cx: -8, cy: -15, r: 2.6 }, body);
    el("circle", { class: "pupil", cx: 8, cy: -15, r: 2.6 }, body);
    el("path", { class: "mouth", d: "M-6 -6 q 6 4 12 0" }, body);
    return frog;
  };

  /**
   * Pose the legs.
   * @param {number} back -1 crouched, 0 at rest, 1 kicked out behind
   * @param {number} front 0 at rest, 1 reaching forward
   */
  Renderer.prototype.setLegs = function (back, front) {
    if (!this.legNodes) return;
    const P = LEG_POSES;
    const b = back < 0 ? lerpPoints(P.backRest, P.backCrouch, -back) : lerpPoints(P.backRest, P.backKick, back);
    const f = lerpPoints(P.frontRest, P.frontReach, front);
    this.legNodes.backRight.setAttribute("d", legPath(b, 1));
    this.legNodes.backLeft.setAttribute("d", legPath(b, -1));
    this.legNodes.frontRight.setAttribute("d", legPath(f, 1));
    this.legNodes.frontLeft.setAttribute("d", legPath(f, -1));
  };

  Renderer.prototype.applyFrog = function () {
    const s = this.frogState;
    this.frogNode.setAttribute("transform", `translate(${s.x} ${s.y}) rotate(${s.angle}) scale(${s.scale})`);
    this.frogNode.setAttribute("opacity", s.opacity);
  };

  Renderer.prototype.updateMist = function (mistLeft) {
    if (!this.mistLayer) return;
    const start = this.pond.level.mist || 1;
    this.mistLayer.setAttribute("opacity", (0.75 * mistLeft) / start);
  };

  /** Screen-reader summary of the pond and frog. */
  Renderer.prototype.describe = function () {
    if (!this.svg || !this.pond) return;
    const p = this.pond;
    const f = p.frog;
    let text = `Pond ${p.width} pads wide and ${p.height} tall. Frog at column ${f.x + 1}, row ${f.y + 1}, facing ${DIR_NAMES[f.dir]}.`;
    if (p.flower) text += ` Flower at column ${p.flower.x + 1}, row ${p.flower.y + 1}.`;
    if (p.totalFlies) text += ` ${p.fliesLeft()} of ${p.totalFlies} flies left.`;
    this.svg.setAttribute("aria-label", text);
  };

  /**
   * Animate a list of events from the interpreter, one after another.
   * @param {Array<object>} events
   * @returns {Promise<void>}
   */
  Renderer.prototype.play = async function (events) {
    for (const e of events) {
      await this.playOne(e);
      // A short pause after each move, so it's easy to follow
      await sleep(this.ms(PAUSE));
    }
    this.describe();
  };

  Renderer.prototype.playOne = async function (e) {
    switch (e.type) {
      case "hop":
      case "jump":
        if (e.outcome === "bonk") return this.bonk(e);
        await this.leap(e);
        if (e.outcome === "splash") return this.splash();
        if (e.ate) this.eatFly(`${e.to.x},${e.to.y}`);
        return undefined;
      case "turn":
        return this.turn(e);
      case "look":
        return this.look(e);
      case "croak":
        return this.bubble(String(e.value), 1300);
      case "wait":
        return e.moving ? undefined : sleep(this.ms(Math.min(e.seconds, 2) * 450));
      case "kick":
        return this.wiggle();
      case "stop":
        return sleep(this.ms(150));
      default:
        return undefined;
    }
  };

  Renderer.prototype.leap = function (e) {
    const [x0, y0] = [this.frogState.x, this.frogState.y];
    const [x1, y1] = centre(e.to.x, e.to.y);
    const pads = Math.max(Math.abs(e.to.x - e.from.x), Math.abs(e.to.y - e.from.y));
    const lift = this.reducedMotion ? 0 : 0.25 + 0.1 * (pads - 1);
    return tween(this.ms(650 + 220 * (pads - 1)), (t) => {
      const k = ease(t);
      this.frogState.x = x0 + (x1 - x0) * k;
      this.frogState.y = y0 + (y1 - y0) * k;
      this.frogState.scale = 1 + lift * Math.sin(Math.PI * t);
      this.applyFrog();
      if (!this.reducedMotion) {
        const pose = jumpPose(t);
        this.setLegs(pose.back, pose.front);
      }
    });
  };

  Renderer.prototype.turn = function (e) {
    const a0 = this.frogState.angle;
    const a1 = a0 + (e.dir === "left" ? -90 : 90);
    return tween(this.ms(500), (t) => {
      this.frogState.angle = a0 + (a1 - a0) * ease(t);
      this.applyFrog();
    });
  };

  Renderer.prototype.bonk = async function (e) {
    const [x0, y0] = [this.frogState.x, this.frogState.y];
    const [tx, ty] = centre(e.toward.x, e.toward.y);
    const dx = (tx - x0) * 0.3;
    const dy = (ty - y0) * 0.3;
    await tween(this.ms(300), (t) => {
      this.frogState.x = x0 + dx * t;
      this.frogState.y = y0 + dy * t;
      this.applyFrog();
    });
    const text = el("text", { class: "bonk", x: x0 + dx * 1.6, y: y0 + dy * 1.6, "text-anchor": "middle" }, this.fxLayer);
    text.textContent = "BONK!";
    await tween(this.ms(400), (t) => {
      this.frogState.x = x0 + dx * (1 - t);
      this.frogState.y = y0 + dy * (1 - t);
      this.applyFrog();
    });
  };

  Renderer.prototype.splash = async function () {
    const { x, y } = this.frogState;
    const rings = [0, 1, 2].map(() => el("circle", { class: "ripple", cx: x, cy: y, r: 4 }, this.fxLayer));
    await tween(this.ms(1000), (t) => {
      rings.forEach((ring, i) => {
        const k = Math.max(0, t - i * 0.15);
        ring.setAttribute("r", 4 + k * 30);
        ring.setAttribute("opacity", 1 - k);
      });
      this.frogState.scale = 1 - 0.5 * t;
      this.frogState.opacity = 1 - 0.7 * t;
      this.applyFrog();
    });
  };

  Renderer.prototype.eatFly = function (key) {
    const node = this.flyNodes.get(key);
    if (!node) return;
    node.classList.add("eaten");
    this.flyNodes.delete(key);
    setTimeout(() => node.remove(), this.ms(300));
  };

  /** Show where the eyes are looking and what they read. */
  Renderer.prototype.look = async function (e) {
    this.updateMist(e.mistLeft);
    const { x, y, angle } = this.frogState;
    const rad = ((angle - 90) * Math.PI) / 180;
    const length = e.value === -1 ? T * 0.6 : (e.value / 300) * T;
    const x2 = x + Math.cos(rad) * length;
    const y2 = y + Math.sin(rad) * length;
    const g = el("g", { class: e.value === -1 ? "look-beam blind" : "look-beam" }, this.fxLayer);
    el("line", { x1: x, y1: y, x2, y2 }, g);
    const label = el("text", { x: x2, y: y2 - 8, "text-anchor": "middle" }, g);
    label.textContent = e.value === -1 ? `-1 (${e.reason})` : `${e.value} mm`;
    await sleep(this.ms(900));
    g.remove();
  };

  /** Speech bubble above the frog. */
  Renderer.prototype.bubble = async function (text, ms) {
    const { x, y } = this.frogState;
    const g = el("g", { class: "croak-bubble" }, this.fxLayer);
    const shown = text.length > 18 ? `${text.slice(0, 17)}…` : text;
    const width = Math.max(40, shown.length * 8 + 16);
    el("rect", { x: x - width / 2, y: y - 62, width, height: 26, rx: 10 }, g);
    el("path", { d: `M${x - 5} ${y - 37} l 5 8 l 5 -8 Z` }, g);
    const t = el("text", { x, y: y - 44, "text-anchor": "middle" }, g);
    t.textContent = shown;
    await sleep(this.ms(ms));
    g.remove();
  };

  Renderer.prototype.wiggle = function () {
    const base = this.frogState.scale;
    return tween(this.ms(300), (t) => {
      this.frogState.scale = base * (1 + 0.06 * Math.sin(t * Math.PI * 4));
      this.applyFrog();
      // Two quick kicks of the back legs
      if (!this.reducedMotion) this.setLegs(t >= 1 ? 0 : Math.abs(Math.sin(t * Math.PI * 2)) * 0.8, 0);
    });
  };

  /** Happy bounce when the level is won. */
  Renderer.prototype.celebrate = function () {
    if (this.reducedMotion) return Promise.resolve();
    return tween(this.ms(600), (t) => {
      this.frogState.scale = 1 + 0.2 * Math.abs(Math.sin(t * Math.PI * 2));
      this.applyFrog();
    });
  };

  Renderer.TILE = T;
  return Renderer;
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = FrogRenderer;
}
