/**
 * Frog Hop blocks -> AIDriver Python: exact output for fixed programs, the
 * line map, name checks, and every level's Python passing the simulator's
 * validator.
 */

const { loadFrog } = require("../helpers/load-frog");
const { loadModules } = require("../helpers/load-app");

const { FrogAst: A, FrogPython, FrogLevels } = loadFrog();

const SETUP = [
  "from aidriver import AIDriver, hold_state",
  "",
  "import aidriver",
  "",
  "aidriver.DEBUG_AIDRIVER = True",
  "my_robot = AIDriver()",
  "",
].join("\n");

/** Python after the setup and helpers. */
const body = (program) => {
  const gen = FrogPython.generate(program);
  return gen.lines.slice(gen.setupLines).join("\n");
};

describe("Generated Python", () => {
  test("an empty program is just the setup", () => {
    expect(FrogPython.generate(A.program([])).code).toBe(SETUP.trimEnd() + "\n");
  });

  test("hop and turn are written as plain AIDriver calls, with their settings", () => {
    const { code } = FrogPython.generate(A.program([A.hop(), A.turnLeft()]));
    expect(code).toBe(
      SETUP +
        [
          "",
          "wheel_speed = 200",
          "hop_time = 1        # Seconds to move one pad (300 mm)",
          "turn_speed = 200",
          "turn_time = 0.5     # Seconds for a 90 degree turn",
          "",
          "my_robot.drive_forward(wheel_speed, wheel_speed)",
          "hold_state(hop_time)",
          "my_robot.brake()",
          "my_robot.rotate_left(turn_speed)",
          "hold_state(turn_time)",
          "my_robot.brake()",
          "",
        ].join("\n"),
    );
    expect(code).not.toContain("def ");
  });

  test("only the settings that are used are written", () => {
    const { code } = FrogPython.generate(A.program([A.turnRight()]));
    expect(code).toContain("my_robot.rotate_right(turn_speed)");
    expect(code).toContain("turn_time");
    expect(code).not.toContain("wheel_speed");
  });

  test("repeat is a counter loop like the starter code; nested loops get their own counter", () => {
    expect(body(A.program([A.repeat(3, [A.repeat(2, [A.hop()])])]))).toBe(
      [
        "my_counter = 0",
        "while my_counter < 3:",
        "    my_counter_2 = 0",
        "    while my_counter_2 < 2:",
        "        my_robot.drive_forward(wheel_speed, wheel_speed)",
        "        hold_state(hop_time)",
        "        my_robot.brake()",
        "        my_counter_2 = my_counter_2 + 1",
        "    my_counter = my_counter + 1",
      ].join("\n"),
    );
  });

  test("forever, while, if and else", () => {
    const program = A.program([
      A.forever([
        A.set("distance", A.look()),
        A.ifDo(
          A.and(A.compare("!=", A.v("distance"), -1), A.compare("<", A.v("distance"), 300)),
          [A.turnRight()],
          [A.hop()],
        ),
      ]),
    ]);
    expect(body(program)).toBe(
      [
        "while True:",
        "    distance = my_robot.read_distance()",
        "    if distance != -1 and distance < 300:",
        "        my_robot.rotate_right(turn_speed)",
        "        hold_state(turn_time)",
        "        my_robot.brake()",
        "    else:",
        "        my_robot.drive_forward(wheel_speed, wheel_speed)",
        "        hold_state(hop_time)",
        "        my_robot.brake()",
      ].join("\n"),
    );
  });

  describe("unfinished blocks aren't shown (no 'pass' or 'None')", () => {
    test("a loop with nothing inside", () => {
      expect(body(A.program([A.hop(), A.whileDo(A.compare(">", A.look(), 300), [])]))).toBe(
        "my_robot.drive_forward(wheel_speed, wheel_speed)\nhold_state(hop_time)\nmy_robot.brake()",
      );
    });

    test("an if with an empty slot, inside repeat forever", () => {
      const gen = FrogPython.generate(A.program([A.forever([A.ifDo(A.missing(), [])])]));
      expect(gen.code).not.toMatch(/\bNone\b|\bpass\b|while True/);
    });

    test("a comparison with one side empty", () => {
      const code = body(A.program([A.ifDo(A.compare("<", A.look(), A.missing()), [A.hop()]), A.turnRight()]));
      expect(code).not.toMatch(/\bif\b|None/);
      expect(code).toContain("my_robot.rotate_right(turn_speed)");
    });

    test("an empty else is dropped but the if stays", () => {
      const code = body(A.program([A.ifDo(A.compare("<", A.look(), 300), [A.hop()], [])]));
      expect(code).toContain("if my_robot.read_distance() < 300:");
      expect(code).not.toContain("else");
    });

    test("an empty function and calls to it", () => {
      const code = body(A.program([A.call("hop"), A.turnLeft()], { hop: [] }));
      expect(code).not.toMatch(/def |hop\(\)|pass/);
      expect(code).toContain("my_robot.rotate_left(turn_speed)");
    });

    test("no level's starter shows 'pass' or 'None'", () => {
      for (const l of FrogLevels.LEVELS.filter((x) => x.starter)) {
        expect(FrogPython.generate(l.starter).code).not.toMatch(/\bpass\b|\bNone\b/);
      }
    });
  });

  test("variables, maths and croak", () => {
    expect(
      body(
        A.program([
          A.set("fly_count", 0),
          A.change("fly_count", 1),
          A.change("fly_count", -2),
          A.croak(A.math("*", A.math("+", A.v("fly_count"), 1), 2)),
          A.croak('Say "hi"'),
        ]),
      ),
    ).toBe(
      [
        "fly_count = 0",
        "fly_count = fly_count + 1",
        "fly_count = fly_count - 2",
        "print((fly_count + 1) * 2)",
        'print("Say \\"hi\\"")',
      ].join("\n"),
    );
  });

  test("brackets only where Python needs them", () => {
    const code = (e) => FrogPython.expression(e);
    expect(code(A.math("-", 10, A.math("-", 4, 2)))).toBe("10 - (4 - 2)");
    expect(code(A.math("+", A.math("*", 2, 3), 4))).toBe("2 * 3 + 4");
    expect(code(A.not(A.or(true, false)))).toBe("not (True or False)");
    expect(code(A.compare("==", A.compare("<", 1, 2), true))).toBe("(1 < 2) == True");
  });

  test("long jump, kick, wait and stop are robot commands", () => {
    expect(body(A.program([A.longJump(3), A.kick(200, 180), A.wait(0.5), A.stop()]))).toBe(
      [
        "my_robot.drive_forward(wheel_speed, wheel_speed)",
        "hold_state(hop_time * 3)",
        "my_robot.brake()",
        "my_robot.drive_forward(200, 180)",
        "hold_state(0.5)",
        "my_robot.brake()",
      ].join("\n"),
    );
  });

  test("functions come first and declare the variables they change as global", () => {
    const program = A.program([A.set("n", 0), A.call("count")], {
      count: [A.change("n", 1), A.repeat(2, [A.croak(A.v("n"))])],
    });
    expect(body(program)).toBe(
      [
        "def count():",
        "    global n",
        "    n = n + 1",
        "    my_counter = 0",
        "    while my_counter < 2:",
        "        print(n)",
        "        my_counter = my_counter + 1",
        "",
        "n = 0",
        "count()",
      ].join("\n"),
    );
  });
});

describe("Line map", () => {
  test("each block knows its own lines and its whole range", () => {
    const hop = A.hop();
    const loop = A.repeat(2, [hop]);
    const gen = FrogPython.generate(A.program([loop]));
    const lineOf = (text) => gen.lines.indexOf(text) + 1;

    // A hop writes three lines; all three belong to its block
    expect(gen.lineMap[hop.id].lines).toEqual([
      lineOf("    my_robot.drive_forward(wheel_speed, wheel_speed)"),
      lineOf("    hold_state(hop_time)"),
      lineOf("    my_robot.brake()"),
    ]);
    expect(gen.lineMap[loop.id].lines).toEqual([
      lineOf("my_counter = 0"),
      lineOf("while my_counter < 2:"),
      lineOf("    my_counter = my_counter + 1"),
    ]);
    expect(gen.lineMap[loop.id].start).toBe(lineOf("my_counter = 0"));
    expect(gen.lineMap[loop.id].end).toBe(gen.lines.length);
    expect(gen.lineToId[lineOf("    hold_state(hop_time)") - 1]).toBe(hop.id);
  });

  test("setup lines belong to no block", () => {
    const gen = FrogPython.generate(A.program([A.hop()]));
    expect(gen.lineToId.slice(0, gen.setupLines).every((id) => id === null)).toBe(true);
  });
});

describe("Name checks", () => {
  const messages = (program) => FrogPython.check(program).map((p) => p.message);

  test("variable names must be Python names", () => {
    expect(messages(A.program([A.set("fly count", 0)]))[0]).toMatch(/letters, numbers and _/);
    expect(messages(A.program([A.set("2fast", 0)]))[0]).toMatch(/can't start with a number/);
    expect(messages(A.program([A.set("while", 0)]))[0]).toMatch(/Python word/);
    expect(messages(A.program([A.set("my_robot", 0)]))[0]).toMatch(/already used/);
    expect(messages(A.program([A.set("my_counter", 0)]))[0]).toMatch(/already used/);
  });

  test("a function can be called hop, even next to hop blocks", () => {
    expect(messages(A.program([A.call("hop"), A.hop()], { hop: [A.stop()] }))).toEqual([]);
  });

  test("calls must match a function, and names can't repeat", () => {
    expect(messages(A.program([A.call("jump")]))[0]).toMatch(/no function called "jump"/);
    expect(messages(A.program([], { a: [], b: [] }))).toEqual([]);
    const twice = { main: [], functions: [{ id: "1", name: "a", body: [] }, { id: "2", name: "a", body: [] }] };
    expect(messages(twice)[0]).toMatch(/two functions/);
  });

  test("empty slots are reported", () => {
    expect(messages(A.program([A.croak(A.missing())]))[0]).toMatch(/empty slot/);
  });
});

describe("Every level's Python is valid AIDriver code", () => {
  beforeAll(() => {
    loadModules(["validator.js"]);
  });

  const programs = [];
  for (const lvl of FrogLevels.LEVELS) {
    programs.push([`level ${lvl.id} solution`, lvl.solution]);
    if (lvl.starter) programs.push([`level ${lvl.id} starter`, lvl.starter]);
  }

  test.each(programs)("%s", (name, program) => {
    expect(FrogPython.check(program)).toEqual([]);
    const { code } = FrogPython.generate(program);
    const result = window.Validator.validate(code);
    expect(result.errors).toEqual([]);
    expect(window.Validator.validateFunctionCalls(code)).toEqual([]);
    expect(window.Validator.validateMethodUsage(code)).toEqual([]);
  });
});

describe("Show setup", () => {
  test("the header is just the imports and robot creation; settings come after it", () => {
    const gen = FrogPython.generate(A.program([A.hop(), A.turnRight()]));
    const header = gen.lines.slice(0, gen.headerLines);
    expect(header.join("\n")).toContain("from aidriver import AIDriver, hold_state");
    expect(header.join("\n")).toContain("my_robot = AIDriver()");
    expect(header.some((l) => /wheel_speed|hop_time|turn_speed|turn_time/.test(l))).toBe(false);
    const settings = gen.lines.slice(gen.headerLines, gen.setupLines).join("\n");
    for (const name of ["wheel_speed", "hop_time", "turn_speed", "turn_time"]) expect(settings).toContain(name);
  });
});
