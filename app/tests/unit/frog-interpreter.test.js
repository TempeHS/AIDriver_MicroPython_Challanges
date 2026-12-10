/**
 * Frog Hop interpreter and levels: every level can be solved on every
 * layout, starters and common wrong answers fail, and the interpreter
 * follows Python's rules.
 */

const { loadFrog, runOnAllLayouts } = require("../helpers/load-frog");

const { FrogAst, FrogPond, FrogInterpreter, FrogLevels } = loadFrog();
const A = FrogAst;

const level = (rows, extra = {}) => ({
  id: "test",
  layouts: [rows],
  goal: { type: "end" },
  ...extra,
});

const run = (lvl, program, options) => FrogInterpreter.runToEnd(program, new FrogPond(lvl), options);

describe("Every level", () => {
  test("has a unique id and belongs to a stage", () => {
    const ids = FrogLevels.LEVELS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of FrogLevels.LEVELS) expect(FrogLevels.stage(l.stage)).toBeDefined();
  });

  test("has a goal, an explanation and step-by-step instructions", () => {
    for (const l of FrogLevels.LEVELS) {
      expect({ id: l.id, task: typeof l.task, explain: l.explain.length > 0, steps: l.steps.length >= 3 })
        .toEqual({ id: l.id, task: "string", explain: true, steps: true });
    }
  });

  test("feedback stands on its own: no pointing to challenges or other levels", () => {
    // One-word titles ("Dodge", "Stairs") are ordinary words, so only check longer ones
    const titles = FrogLevels.LEVELS.map((l) => l.title).filter((t) => t.includes(" "));
    for (const l of FrogLevels.LEVELS) {
      const text = [l.task, ...l.explain, ...l.steps, ...(l.hints || []), l.pythonNote || ""].join(" ");
      expect({ id: l.id, challenge: /Challenge/.test(text) }).toEqual({ id: l.id, challenge: false });
      for (const title of titles.filter((t) => t !== l.title)) {
        expect({ id: l.id, mentions: text.includes(title) ? title : null }).toEqual({ id: l.id, mentions: null });
      }
    }
  });

  test("each stage ends with a Fix the Frog level, except functions and algorithms", () => {
    for (const stage of FrogLevels.STAGES.filter((s) => s.id <= 4)) {
      const levels = FrogLevels.inStage(stage.id);
      expect(levels[levels.length - 1].title).toMatch(/^Fix the Frog/);
    }
  });

  test.each(FrogLevels.LEVELS.map((l) => [l.id, l.title, l]))(
    "level %i (%s): the solution wins on every layout within the block limit",
    (id, title, lvl) => {
      const results = runOnAllLayouts(lvl, lvl.solution);
      results.forEach((r) => expect({ status: r.status, message: r.message }).toEqual({ status: "won", message: expect.any(String) }));
      expect(A.countBlocks(lvl.solution)).toBeLessThanOrEqual(lvl.maxBlocks);
    },
  );

  test.each(FrogLevels.LEVELS.filter((l) => l.starter && l.starter.main.length).map((l) => [l.id, l]))(
    "level %i: the starter program doesn't solve it",
    (id, lvl) => {
      const results = runOnAllLayouts(lvl, lvl.starter);
      expect(results.some((r) => r.status === "lost")).toBe(true);
    },
  );

  test("levels with several layouts need different moves on each (no single hard-coded answer)", () => {
    for (const lvl of FrogLevels.LEVELS.filter((l) => l.layouts.length > 1)) {
      // Record the hop/turn moves the solution makes on each layout...
      const moveLists = lvl.layouts.map((_, i) => {
        const pond = new FrogPond(lvl, i);
        FrogInterpreter.runToEnd(lvl.solution, pond, { maxSteps: lvl.maxSteps });
        return pond.actions.filter((a) => a !== "look" && a !== "croak" && a !== "wait");
      });
      // ...then replay layout 0's moves on the others: they must not all win
      const replay = A.program(moveLists[0].map((m) => (m === "hop" ? A.hop() : A.turn(m.split(" ")[1]))));
      const wins = lvl.layouts.map((_, i) =>
        FrogInterpreter.runToEnd(replay, new FrogPond(lvl, i), { maxSteps: lvl.maxSteps }).status === "won",
      );
      if (lvl.goal.croak !== "distance") expect({ level: lvl.id, allWin: wins.every(Boolean) }).toEqual({ level: lvl.id, allWin: false });
    }
  });
});

describe("Hopping too far", () => {
  test("an extra hop past the flower lands in the water", () => {
    const lvl = FrogLevels.get(1);
    const r = FrogInterpreter.runToEnd(A.program([A.hop(), A.hop(), A.hop(), A.hop()]), new FrogPond(lvl));
    expect(r.status).toBe("lost");
    expect(r.message).toMatch(/hopped past the flower into the water/);
  });

  test("stopping on the flower wins", () => {
    const lvl = FrogLevels.get(1);
    const r = FrogInterpreter.runToEnd(A.program([A.hop(), A.hop(), A.hop()]), new FrogPond(lvl));
    expect(r.message).toBe("The frog stopped on the flower!");
  });

  test("levels won by stopping on the flower have water all round the pads", () => {
    const stopLevels = FrogLevels.LEVELS.filter((l) => l.goal.type === "end" && l.goal.flower && !FrogAst.typesUsed(l.solution).has("look"));
    expect(stopLevels.length).toBeGreaterThan(5);
    for (const lvl of stopLevels) {
      for (const rows of lvl.layouts) {
        const edge = [rows[0], rows[rows.length - 1], ...rows.map((r) => r[0] + r[r.length - 1])].join("");
        expect({ level: lvl.id, edge: /^~+$/.test(edge) }).toEqual({ level: lvl.id, edge: true });
      }
    }
  });
});

describe("Common wrong answers lose", () => {
  test("Misty Morning without waiting for the mist", () => {
    const lvl = FrogLevels.get(16);
    const program = A.program([A.whileDo(A.compare(">", A.look(), 300), [A.hop()])]);
    expect(runOnAllLayouts(lvl, program).every((r) => r.status === "lost")).toBe(true);
  });

  test("Misty Logs without the -1 check", () => {
    const lvl = FrogLevels.get(19);
    const program = A.program([
      A.forever([A.ifDo(A.compare("<", A.look(), 300), [A.turnRight()], [A.hop()])]),
    ]);
    expect(runOnAllLayouts(lvl, program).every((r) => r.status === "lost")).toBe(true);
  });

  test("Fly Counter counting the hops after the loop", () => {
    const lvl = FrogLevels.get(10);
    const program = A.program([A.set("fly_count", 0), A.repeat(6, [A.hop()]), A.croak(A.v("fly_count"))]);
    expect(runOnAllLayouts(lvl, program)[0].message).toMatch(/croaked "0"/);
  });

  test("Find the Way with only right turns gets stuck", () => {
    const lvl = FrogLevels.get(21);
    const program = A.program([
      A.forever([A.ifDo(A.compare(">", A.look(), 300), [A.hop()], [A.turnRight()])]),
    ]);
    expect(runOnAllLayouts(lvl, program).some((r) => r.status === "lost")).toBe(true);
  });
});

describe("Stepping", () => {
  test("yields a step before each statement and an action after each move", () => {
    const pond = new FrogPond(level(["F", "o", "S"], { goal: { type: "reach", flower: true } }));
    const program = A.program([A.hop(), A.hop()]);
    const it = new FrogInterpreter(program, pond).run();
    const seen = [];
    let r = it.next();
    while (!r.done) {
      seen.push(r.value.type === "step" ? "step" : r.value.events[0].type);
      r = it.next();
    }
    expect(seen).toEqual(["step", "hop", "step", "hop"]);
    expect(r.value.status).toBe("won");
  });

  test("look yields its own action with the reading", () => {
    const pond = new FrogPond(level(["#", "S"]));
    const it = new FrogInterpreter(A.program([A.croak(A.look())]), pond).run();
    const actions = [];
    for (let r = it.next(); !r.done; r = it.next()) if (r.value.type === "action") actions.push(r.value.events[0]);
    expect(actions.map((e) => e.type)).toEqual(["look", "croak"]);
    expect(actions[1].value).toBe("150");
  });
});

describe("Ending early", () => {
  const twoPads = level(["F", "o", "S"], { goal: { type: "reach", flower: true } });

  test("reaching the flower ends the level; extra blocks don't run", () => {
    const r = run(twoPads, A.program([A.hop(), A.hop(), A.hop()]));
    expect(r.status).toBe("won");
    expect(r.stoppedEarly).toBe(true);
    expect(r.pond.frog).toMatchObject({ x: 0, y: 0 });
    expect(r.pond.actions).toEqual(["hop", "hop"]);
  });

  test("a loop with repeats left over stopped early; one that finishes on the goal didn't", () => {
    expect(run(twoPads, A.program([A.repeat(5, [A.hop()])])).stoppedEarly).toBe(true);
    expect(run(twoPads, A.program([A.repeat(2, [A.hop()])])).stoppedEarly).toBe(false);
  });

  test("a program that ends exactly on the goal didn't stop early", () => {
    const r = run(twoPads, A.program([A.hop(), A.hop()]));
    expect(r.status).toBe("won");
    expect(r.stoppedEarly).toBe(false);
  });
});

describe("Python rules", () => {
  const open = level(["o", "o", "o", "o", "S"]);

  test("repeat counts up from 0 while the counter is below the number", () => {
    const r = run(open, A.program([A.set("n", 0), A.repeat(2.5, [A.change("n", 1)]), A.croak(A.v("n"))]));
    expect(r.pond.croaks).toEqual(["3"]);
  });

  test("a variable must be set before it's used", () => {
    const r = run(open, A.program([A.croak(A.v("count"))]));
    expect(r.status).toBe("lost");
    expect(r.error).toMatch(/"count" doesn't have a value yet/);
    expect(r.errorId).toBeDefined();
  });

  test("maths and comparisons", () => {
    const r = run(open, A.program([
      A.croak(A.math("+", 2, A.math("*", 3, 4))),
      A.croak(A.math("/", 7, 2)),
      A.croak(A.compare("!=", 1, -1)),
      A.croak(A.and(true, A.not(true))),
    ]));
    expect(r.pond.croaks).toEqual(["14", "3.5", "True", "False"]);
  });

  test("dividing by zero is an error", () => {
    expect(run(open, A.program([A.croak(A.math("/", 1, 0))])).error).toMatch(/divide by zero/);
  });

  test("and doesn't look at its second part when the first is false", () => {
    const pond = new FrogPond(level(["#", "S"]));
    FrogInterpreter.runToEnd(A.program([A.croak(A.and(false, A.compare("<", A.look(), 300)))]), pond);
    expect(pond.actions).not.toContain("look");
  });

  test("functions run their body; unknown functions are an error", () => {
    const r = run(open, A.program([A.call("two"), A.croak(A.v("x"))], { two: [A.set("x", 2)] }));
    expect(r.pond.croaks).toEqual(["2"]);
    expect(run(open, A.program([A.call("nope")])).error).toMatch(/no function called "nope"/);
  });

  test("a function that calls itself forever is stopped", () => {
    const r = run(open, A.program([A.call("again")], { again: [A.call("again")] }));
    expect(r.error).toMatch(/keeps calling itself/);
  });

  test("leg speeds must be 0-255", () => {
    expect(run(open, A.program([A.kick(300, 200)])).error).toMatch(/0 to 255/);
  });

  test("long jump needs a whole number of pads", () => {
    expect(run(open, A.program([A.longJump(1.5)])).error).toMatch(/whole number/);
  });

  test("an empty slot is an error on its block", () => {
    const r = run(open, A.program([A.whileDo(A.missing(), [A.hop()])]));
    expect(r.error).toMatch(/empty slot/);
  });

  test("an endless loop makes the frog tired", () => {
    const r = run(open, A.program([A.forever([])]), { maxSteps: 50 });
    expect(r.status).toBe("lost");
    expect(r.message).toMatch(/too many steps/);
  });
});

describe("Stars", () => {
  const level = FrogLevels.get(21); // maxBlocks 11

  test("★★★ at the target or fewer, ★★ up to 2 over, ★ beyond", () => {
    expect(FrogLevels.starsFor(level, 9)).toBe(3);
    expect(FrogLevels.starsFor(level, 11)).toBe(3);
    expect(FrogLevels.starsFor(level, 12)).toBe(2);
    expect(FrogLevels.starsFor(level, 13)).toBe(2);
    expect(FrogLevels.starsFor(level, 14)).toBe(1);
  });

  test("targets come from maxBlocks plus the slack", () => {
    expect(FrogLevels.starTargets(level)).toEqual({ three: 11, two: 11 + FrogLevels.STAR_SLACK });
  });

  test.each(FrogLevels.LEVELS.map((l) => [l.id, l.title, l]))("level %i (%s): the reference solution earns ★★★", (_id, _t, l) => {
    expect(FrogLevels.starsFor(l, FrogAst.countBlocks(l.solution))).toBe(3);
  });
});

describe("Required structures (hard rule)", () => {
  // Write loops out move by move, the way a student might avoid them
  const unroll = (stmts) =>
    stmts.flatMap((s) => {
      if (s.type === "repeat" && s.times.type === "num") return Array.from({ length: s.times.value }, () => unroll(s.body)).flat();
      if (s.type === "forever") return Array.from({ length: 4 }, () => unroll(s.body)).flat();
      return [s];
    });

  test.each(FrogLevels.LEVELS.map((l) => [l.id, l.title, l]))("level %i (%s): the reference solution uses everything required", (_id, _t, l) => {
    // On every pond, the required structures actually run
    for (const r of runOnAllLayouts(l, l.solution)) expect(FrogLevels.missingRequired(l, r.typesRun)).toEqual([]);
  });

  test("every level past the first stage requires something", () => {
    for (const l of FrogLevels.LEVELS.filter((x) => x.stage > 1)) expect((l.requires || []).length).toBeGreaterThan(0);
  });

  test.each([5, 6, 7, 8, 9])("level %i: writing the loop out still reaches the flower but misses the requirement", (id) => {
    const l = FrogLevels.get(id);
    const noLoop = { main: unroll(l.solution.main), functions: [] };
    const results = runOnAllLayouts(l, noLoop);
    expect(results.every((r) => r.status === "won")).toBe(true);
    expect(FrogLevels.missingRequired(l, results[0].typesRun).length).toBeGreaterThan(0);
  });

  test("required blocks are listed with the words on the blocks", () => {
    expect(FrogLevels.listBlocks(["forever"])).toBe("'repeat forever'");
    expect(FrogLevels.listBlocks(["forever", "if", "look"])).toBe("'repeat forever', 'if … then' and 'distance ahead'");
  });

  test("a function only counts when it's called", () => {
    const l = FrogLevels.get(20);
    const r = runOnAllLayouts(l, A.program([A.kick(200, 200)], { hop: [A.kick(200, 200)] }))[0];
    expect(FrogLevels.missingRequired(l, r.typesRun)).toEqual(["def", "call"]);
  });

  test("a loop tacked on after the frog has won doesn't count", () => {
    const l = FrogLevels.get(8);
    const moves = unroll(l.solution.main);
    const r = runOnAllLayouts(l, A.program([...moves, A.forever([])]))[0];
    expect(r.status).toBe("won");
    expect(FrogLevels.missingRequired(l, r.typesRun)).toEqual(["forever"]);
  });

  test("blocks in a function nobody calls don't count", () => {
    const l = FrogLevels.get(8);
    const r = runOnAllLayouts(l, A.program(unroll(l.solution.main), { spare: [A.forever([A.hop()])] }))[0];
    expect(FrogLevels.missingRequired(l, r.typesRun)).toEqual(["forever"]);
  });

  test("structures used inside a called function count", () => {
    const l = FrogLevels.get(8);
    const r = runOnAllLayouts(l, A.program([A.call("go")], { go: l.solution.main }))[0];
    expect(r.status).toBe("won");
    expect(FrogLevels.missingRequired(l, r.typesRun)).toEqual([]);
  });

  test("a sensor read inside another block counts", () => {
    const l = FrogLevels.get(14);
    const r = runOnAllLayouts(l, l.solution)[0];
    expect(r.typesRun.has("look")).toBe(true);
  });
});
