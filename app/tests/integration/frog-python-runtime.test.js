/**
 * The Python each Frog Hop level generates runs in the real simulator
 * runtime (Skulpt + the AIDriver stub) without errors, and for levels that
 * don't use the sensor, the robot gets the same moves the frog made:
 *   hop / long jump -> drive_forward, hold_state, brake
 *   turn            -> rotate_left|right, hold_state, brake
 *   kick, wait, stop -> drive_forward, hold_state, brake
 */

const { loadSkulpt, loadModules, captureDebugPanel, makeRobot } = require("../helpers/load-app");
const { loadFrog } = require("../helpers/load-frog");

const { FrogAst, FrogPond, FrogInterpreter, FrogPython, FrogLevels } = loadFrog();

jest.setTimeout(30000);

let output;
let commands;
let stopAfter;

beforeAll(() => {
  loadSkulpt();
  loadModules(["simulator.js", "aidriver-stub.js", "python-runner.js", "app.js"]);
  window.render = () => {};
  output = captureDebugPanel().messages;
  window.Editor = { highlightLine() {}, clearHighlight() {}, markError() {} };
  PythonRunner.init();

  // Record each robot command; stop endless programs once we have enough
  const queue = AIDriverStub.queueCommand.bind(AIDriverStub);
  AIDriverStub.queueCommand = (cmd) => {
    queue(cmd);
    if (cmd.type !== "init") commands.push(cmd.type);
    if (stopAfter && commands.length >= stopAfter) PythonRunner.stop();
  };
});

beforeEach(() => {
  output.length = 0;
  commands = [];
  stopAfter = 0;
  App.speedMultiplier = 1e6; // hold_state returns almost at once
  Simulator.setSpeed(1);
  App.robot = makeRobot();
});

/** The robot commands a frog action list should produce. */
function expectedCommands(actions) {
  const out = [];
  for (const a of actions) {
    if (a === "hop" || a.startsWith("jump")) out.push("drive_forward", "hold_state", "brake");
    else if (a === "turn left") out.push("rotate_left", "hold_state", "brake");
    else if (a === "turn right") out.push("rotate_right", "hold_state", "brake");
    else if (a === "kick") out.push("drive_forward");
    else if (a === "wait") out.push("hold_state");
    else if (a === "stop") out.push("brake");
  }
  return out;
}

const usesSensor = (program) => FrogAst.typesUsed(program).has("look");

describe.each(FrogLevels.LEVELS.map((l) => [l.id, l.title, l]))("level %i: %s", (id, title, level) => {
  test("solution's Python runs without errors", async () => {
    const pond = new FrogPond(level, 0);
    FrogInterpreter.runToEnd(level.solution, pond, { maxSteps: level.maxSteps });
    const expected = expectedCommands(pond.actions);

    // Endless loops: stop once the robot has done everything the frog did
    stopAfter = usesSensor(level.solution) ? 60 : expected.length;

    await PythonRunner.run(FrogPython.generate(level.solution).code);

    expect(output.filter((m) => m.startsWith("ERROR"))).toEqual([]);
    if (!usesSensor(level.solution)) {
      expect(commands.slice(0, expected.length)).toEqual(expected);
    }
  });
});

test("croak becomes print and shows in the output", async () => {
  const program = FrogLevels.get(10).solution;
  await PythonRunner.run(FrogPython.generate(program).code);
  expect(output).toContain("6");
});
