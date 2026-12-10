/**
 * Frog Hop pond rules: moves, splash, bonk, the eyes (sensor), mist, legs,
 * and how each kind of goal is won or lost.
 */

const { loadFrog } = require("../helpers/load-frog");

const { FrogPond } = loadFrog();

/** A one-layout test level. */
function level(rows, extra = {}) {
  return { id: "test", layouts: [rows], goal: { type: "reach", flower: true }, ...extra };
}

describe("Layout", () => {
  test("reads tiles, start, flower and flies", () => {
    const pond = new FrogPond(level(["~F#", "*om", "~S~"]));
    expect(pond.width).toBe(3);
    expect(pond.height).toBe(3);
    expect(pond.tileAt(0, 0)).toBe("water");
    expect(pond.tileAt(2, 0)).toBe("log");
    expect(pond.tileAt(2, 1)).toBe("mist");
    expect(pond.tileAt(1, 0)).toBe("pad");
    expect(pond.tileAt(-1, 0)).toBe("reeds");
    expect(pond.flower).toEqual({ x: 1, y: 0 });
    expect(pond.frog).toEqual({ x: 1, y: 2, dir: 0 });
    expect(pond.fliesLeft()).toBe(1);
  });

  test("Z is the start and the flower", () => {
    const pond = new FrogPond(level(["Z"]));
    expect(pond.onFlower()).toBe(true);
  });

  test("start direction comes from the level", () => {
    expect(new FrogPond(level(["So"], { dir: "E" })).frog.dir).toBe(1);
  });

  test("a layout without a start is an error", () => {
    expect(() => new FrogPond(level(["oF"]))).toThrow(/no start/);
  });
});

describe("Hopping", () => {
  test("hop lands on the pad ahead", () => {
    const pond = new FrogPond(level(["~F~", "~o~", "~S~"]));
    const [e] = pond.hop();
    expect(e).toMatchObject({ type: "hop", from: { x: 1, y: 2 }, to: { x: 1, y: 1 }, outcome: "land" });
    expect(pond.status).toBe("playing");
  });

  test("reaching the flower wins a reach goal straight away", () => {
    const pond = new FrogPond(level(["F", "S"]));
    pond.hop();
    expect(pond.status).toBe("won");
    expect(pond.message).toMatch(/flower/);
  });

  test("hopping into water is a splash", () => {
    const pond = new FrogPond(level(["~", "S"]));
    expect(pond.hop()[0].outcome).toBe("splash");
    expect(pond.status).toBe("lost");
    expect(pond.message).toMatch(/Splash/);
  });

  test("hopping into a log or the reeds is a bonk, and the frog doesn't move", () => {
    const logPond = new FrogPond(level(["#", "S"]));
    expect(logPond.hop()[0]).toMatchObject({ outcome: "bonk", to: { x: 0, y: 1 } });
    expect(logPond.message).toMatch(/log/);

    const edgePond = new FrogPond(level(["S"]));
    edgePond.hop();
    expect(edgePond.message).toMatch(/reeds/);
  });

  test("a long jump flies over water but not over logs", () => {
    const over = new FrogPond(level(["F", "~", "S"]));
    expect(over.jump(2)[0]).toMatchObject({ type: "jump", outcome: "land" });
    expect(over.status).toBe("won");

    const blocked = new FrogPond(level(["F", "#", "S"]));
    expect(blocked.jump(2)[0].outcome).toBe("bonk");
  });

  test("landing on a fly eats it", () => {
    const pond = new FrogPond(level(["*", "S"], { goal: { type: "end" } }));
    expect(pond.hop()[0].ate).toBe(true);
    expect(pond.eaten).toBe(1);
    expect(pond.fliesLeft()).toBe(0);
  });

  test("nothing happens after the level is over", () => {
    const pond = new FrogPond(level(["F", "S"]));
    pond.hop();
    expect(pond.hop()).toEqual([]);
    expect(pond.turn("left")).toEqual([]);
  });
});

describe("Turning", () => {
  test("turns are a quarter turn each way", () => {
    const pond = new FrogPond(level(["S"]));
    pond.turn("right");
    expect(pond.frog.dir).toBe(1);
    pond.turn("left");
    pond.turn("left");
    expect(pond.frog.dir).toBe(3);
  });
});

describe("Eyes (ultrasonic sensor)", () => {
  test("distance is from the middle of the pad to the log, 300 mm a pad", () => {
    expect(new FrogPond(level(["#", "S"])).look().value).toBe(150);
    expect(new FrogPond(level(["#", "o", "o", "S"])).look().value).toBe(750);
  });

  test("the eyes see over water but not past the edge", () => {
    expect(new FrogPond(level(["~", "~", "S"])).look().value).toBe(750);
  });

  test("morning mist gives -1 for the first looks, then clears", () => {
    const pond = new FrogPond(level(["#", "S"], { mist: 2 }));
    expect(pond.look().value).toBe(-1);
    expect(pond.look().value).toBe(-1);
    expect(pond.look().value).toBe(150);
  });

  test("standing on a mist pad gives -1", () => {
    const pond = new FrogPond(level(["o", "m", "S"]));
    pond.hop();
    const { value, events } = pond.look();
    expect(value).toBe(-1);
    expect(events[0].reason).toBe("mist");
  });
});

describe("Legs (drive_forward, hold_state, brake)", () => {
  test("kicking legs move one pad per second of waiting", () => {
    const pond = new FrogPond(level(["~", "o", "o", "S"], { goal: { type: "end" } }));
    pond.kick(200, 200);
    const events = pond.wait(2);
    expect(events.filter((e) => e.type === "hop")).toHaveLength(2);
    expect(pond.frog.y).toBe(1);
  });

  test("half seconds add up", () => {
    const pond = new FrogPond(level(["~", "o", "S"], { goal: { type: "end" } }));
    pond.kick(200, 200);
    pond.wait(0.5);
    expect(pond.frog.y).toBe(2);
    pond.wait(0.5);
    expect(pond.frog.y).toBe(1);
  });

  test("a stopped frog doesn't move when waiting", () => {
    const pond = new FrogPond(level(["o", "S"], { goal: { type: "end" } }));
    pond.kick(200, 200);
    pond.stop();
    pond.wait(3);
    expect(pond.frog.y).toBe(1);
  });

  test("ending the program while kicking loses", () => {
    const pond = new FrogPond(level(["o", "S"], { goal: { type: "end" } }));
    pond.kick(200, 200);
    pond.finish();
    expect(pond.message).toMatch(/still kicking/);
  });
});

describe("Goals checked when the program ends", () => {
  test("end on the flower", () => {
    const win = new FrogPond(level(["F", "S"], { goal: { type: "end", flower: true } }));
    win.hop();
    expect(win.status).toBe("playing"); // not until the end
    win.finish();
    expect(win.status).toBe("won");

    const lose = new FrogPond(level(["F", "S"], { goal: { type: "end", flower: true } }));
    lose.finish();
    expect(lose.message).toMatch(/isn't on the flower/);
  });

  test("all flies, then croak the count", () => {
    const goal = { type: "end", allFlies: true, croak: "flies" };
    const right = new FrogPond(level(["*", "*", "S"], { goal }));
    right.hop();
    right.hop();
    right.croak("2");
    right.finish();
    expect(right.status).toBe("won");

    const wrong = new FrogPond(level(["*", "*", "S"], { goal }));
    wrong.hop();
    wrong.hop();
    wrong.croak("3");
    wrong.finish();
    expect(wrong.message).toMatch(/croaked "3"/);

    const silent = new FrogPond(level(["*", "S"], { goal }));
    silent.hop();
    silent.finish();
    expect(silent.message).toMatch(/never croaked/);

    const hungry = new FrogPond(level(["*", "*", "S"], { goal }));
    hungry.hop();
    hungry.finish();
    expect(hungry.message).toMatch(/1 fly left/);
  });

  test("croak the distance ahead", () => {
    const goal = { type: "end", croak: "distance" };
    const pond = new FrogPond(level(["#", "o", "S"], { goal }));
    pond.croak("450");
    pond.finish();
    expect(pond.status).toBe("won");
  });

  test("a reach goal not reached by the end loses", () => {
    const pond = new FrogPond(level(["F", "o", "S"]));
    pond.hop();
    pond.finish();
    expect(pond.message).toMatch(/before the frog reached the flower/);
  });

  test("eat-every-fly levels win on the last fly", () => {
    const pond = new FrogPond(level(["*", "*", "S"], { goal: { type: "reach", allFlies: true } }));
    pond.hop();
    expect(pond.status).toBe("playing");
    pond.hop();
    expect(pond.message).toMatch(/every fly/);
  });

  test("getting tired loses", () => {
    const pond = new FrogPond(level(["S"]));
    pond.tired();
    expect(pond.message).toMatch(/too many steps/);
  });
});
