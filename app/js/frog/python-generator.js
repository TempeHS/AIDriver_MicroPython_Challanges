/**
 * Frog Hop - blocks to AIDriver Python
 *
 * Turns a program tree (see ast.js) into Python for the AIDriver robot, in
 * the style of the challenge starter code: plain AIDriver calls
 * (my_robot.drive_forward, hold_state, my_robot.brake) and counter
 * while-loops. Each move block writes the robot calls in full. Also records which lines each block
 * wrote, so a block and its Python can be highlighted together.
 */

const FrogPython = (function () {
  "use strict";

  const INDENT = "    ";

  const SETUP = [
    "from aidriver import AIDriver, hold_state",
    "",
    "import aidriver",
    "",
    "aidriver.DEBUG_AIDRIVER = True",
    "my_robot = AIDriver()",
  ];

  const PYTHON_KEYWORDS = new Set(
    (
      "False None True and as assert async await break class continue def del elif else except " +
      "finally for from global if import in is lambda nonlocal not or pass raise return try while with yield"
    ).split(" "),
  );

  // Names the generated program already uses
  const RESERVED = new Set([
    "my_robot",
    "AIDriver",
    "aidriver",
    "hold_state",
    "print",
    "wheel_speed",
    "hop_time",
    "turn_speed",
    "turn_time",
  ]);

  const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

  // Operator precedence (higher binds tighter)
  const PREC = { or: 1, and: 2, not: 3, compare: 4, "+": 5, "-": 5, "*": 6, "/": 6, unary: 7, atom: 9 };

  /** Python literal for a number. */
  function number(value) {
    if (Number.isInteger(value)) return String(value);
    return String(Math.round(value * 1e6) / 1e6);
  }

  /** Python string literal. */
  function string(value) {
    return `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`;
  }

  /**
   * Python for an expression.
   * @returns {[string, number]} Code and its precedence.
   */
  function expression(e) {
    if (!e || e.type === "missing") return ["None", PREC.atom];
    switch (e.type) {
      case "num":
        return [number(e.value), e.value < 0 ? PREC.unary : PREC.atom];
      case "text":
        return [string(e.value), PREC.atom];
      case "bool":
        return [e.value ? "True" : "False", PREC.atom];
      case "var":
        return [e.name, PREC.atom];
      case "look":
        return ["my_robot.read_distance()", PREC.atom];
      case "math": {
        const p = PREC[e.op];
        const left = wrap(e.a, p, false);
        const right = wrap(e.b, p, e.op === "-" || e.op === "/");
        return [`${left} ${e.op} ${right}`, p];
      }
      case "compare":
        return [`${wrap(e.a, PREC.compare, true)} ${e.op} ${wrap(e.b, PREC.compare, true)}`, PREC.compare];
      case "logic": {
        const p = PREC[e.op];
        return [`${wrap(e.a, p, false)} ${e.op} ${wrap(e.b, p, true)}`, p];
      }
      case "not":
        return [`not ${wrap(e.a, PREC.not, false)}`, PREC.not];
      default:
        return ["None", PREC.atom];
    }
  }

  /** Expression code, in brackets if it binds less tightly than its parent. */
  function wrap(e, parentPrec, strict) {
    const [code, prec] = expression(e);
    const needs = strict ? prec <= parentPrec : prec < parentPrec;
    return needs ? `(${code})` : code;
  }

  const code = (e) => expression(e)[0];

  /** Which helper code the program needs. */
  /** An expression with every slot filled in. */
  const filled = (e) => !!e && e.type !== "missing" && FrogAst.exprsOf(e).every(filled);

  /**
   * Only finished blocks become Python. A block with an empty slot, or a loop
   * or if with nothing inside, is left out until it's finished, so the panel
   * never shows placeholder code like "if None:" or "pass", which real AIDriver
   * programs don't use. (The Run button still reports empty slots.)
   * @param {Array} list statements
   * @param {Set<string>} fns names of functions that are shown
   */
  function finished(list, fns) {
    const out = [];
    for (const s of list || []) {
      if (!FrogAst.exprsOf(s).every(filled)) continue;
      if (s.type === "call" && !fns.has(s.name)) continue;
      if (["repeat", "forever", "while"].includes(s.type)) {
        const body = finished(s.body, fns);
        if (body.length) out.push({ ...s, body });
      } else if (s.type === "if") {
        const then = finished(s.then, fns);
        const otherwise = s.else ? finished(s.else, fns) : [];
        if (then.length) out.push({ ...s, then, else: otherwise.length ? otherwise : null });
      } else {
        out.push(s);
      }
    }
    return out;
  }

  /** The finished part of a program (see finished). */
  function finishedProgram(program) {
    // A function counts once it has a finished block inside (calls can't nest deeply, so two passes settle it)
    let fns = new Set((program.functions || []).map((f) => f.name));
    for (let pass = 0; pass < 2; pass++) {
      fns = new Set((program.functions || []).filter((f) => finished(f.body, fns).length).map((f) => f.name));
    }
    return {
      main: finished(program.main, fns),
      functions: (program.functions || [])
        .filter((f) => fns.has(f.name))
        .map((f) => ({ ...f, body: finished(f.body, fns) })),
    };
  }

  function usage(program) {
    const used = { hop: false, turnLeft: false, turnRight: false, longJump: false };
    FrogAst.walk(program, (n) => {
      if (n.type === "hop") used.hop = true;
      if (n.type === "long_jump") used.longJump = true;
      if (n.type === "turn" && n.dir === "left") used.turnLeft = true;
      if (n.type === "turn" && n.dir === "right") used.turnRight = true;
    });
    return used;
  }

  /** Variables a function body assigns (they need `global`). */
  function assignedIn(body) {
    const names = new Set();
    FrogAst.walk({ main: body, functions: [] }, (n) => {
      if (n.type === "set" || n.type === "change") names.add(n.name);
    });
    return Array.from(names);
  }

  /**
   * Generate Python.
   * @param {{main: Array, functions: Array}} program
   * @returns {{code: string, lines: string[], lineMap: Object<string, {lines: number[], start: number, end: number}>, lineToId: Array<?string>, setupLines: number, headerLines: number}}
   *   setupLines: lines before the program (header + settings); headerLines: just the import/robot header
   */
  function generate(fullProgram) {
    const program = finishedProgram(fullProgram);
    const lines = [];
    const lineToId = [];
    const lineMap = {};

    const emit = (text, id = null, depth = 0) => {
      lines.push(text === "" ? "" : INDENT.repeat(depth) + text);
      lineToId.push(id);
      if (id) {
        if (!lineMap[id]) lineMap[id] = { lines: [], start: lines.length, end: lines.length };
        lineMap[id].lines.push(lines.length);
        lineMap[id].end = lines.length;
      }
    };

    // Grow a block's range to cover the lines its children wrote
    const extend = (id) => {
      if (lineMap[id]) lineMap[id].end = lines.length;
    };

    const used = usage(program);

    SETUP.forEach((l) => emit(l));
    emit("");
    // "Show setup" hides only these lines; the robot settings below stay visible
    const headerLines = lines.length;

    if (used.hop || used.longJump || used.turnLeft || used.turnRight) {
      if (used.hop || used.longJump) {
        emit("wheel_speed = 200");
        emit("hop_time = 1        # Seconds to move one pad (300 mm)");
      }
      if (used.turnLeft || used.turnRight) {
        emit("turn_speed = 200");
        emit("turn_time = 0.5     # Seconds for a 90 degree turn");
      }
      emit("");
    }

    const setupLines = lines.length;

    // Lists are already finished (never empty except the main program)
    const block = (list, depth, scope) => (list || []).forEach((s) => statement(s, depth, scope));

    const statement = (s, d, scope) => {
      switch (s.type) {
        case "hop":
          // Plain AIDriver calls: drive forward for one pad's time, then stop
          emit("my_robot.drive_forward(wheel_speed, wheel_speed)", s.id, d);
          emit("hold_state(hop_time)", s.id, d);
          emit("my_robot.brake()", s.id, d);
          break;
        case "turn":
          emit(`my_robot.rotate_${s.dir}(turn_speed)`, s.id, d);
          emit("hold_state(turn_time)", s.id, d);
          emit("my_robot.brake()", s.id, d);
          break;
        case "long_jump":
          emit("my_robot.drive_forward(wheel_speed, wheel_speed)", s.id, d);
          emit(`hold_state(hop_time * ${wrap(s.pads, PREC["*"], true)})`, s.id, d);
          emit("my_robot.brake()", s.id, d);
          break;
        case "croak":
          emit(`print(${code(s.value)})`, s.id, d);
          break;
        case "wait":
          emit(`hold_state(${code(s.seconds)})`, s.id, d);
          break;
        case "kick":
          emit(`my_robot.drive_forward(${code(s.right)}, ${code(s.left)})`, s.id, d);
          break;
        case "stop":
          emit("my_robot.brake()", s.id, d);
          break;
        case "repeat": {
          const counter = scope.repeatDepth === 0 ? "my_counter" : `my_counter_${scope.repeatDepth + 1}`;
          emit(`${counter} = 0`, s.id, d);
          emit(`while ${counter} < ${wrap(s.times, PREC.compare, true)}:`, s.id, d);
          block(s.body, d + 1, { ...scope, repeatDepth: scope.repeatDepth + 1 });
          emit(`${counter} = ${counter} + 1`, s.id, d + 1);
          extend(s.id);
          break;
        }
        case "forever":
          emit("while True:", s.id, d);
          block(s.body, d + 1, scope);
          extend(s.id);
          break;
        case "while":
          emit(`while ${code(s.cond)}:`, s.id, d);
          block(s.body, d + 1, scope);
          extend(s.id);
          break;
        case "if":
          emit(`if ${code(s.cond)}:`, s.id, d);
          block(s.then, d + 1, scope);
          if (s.else) {
            emit("else:", s.id, d);
            block(s.else, d + 1, scope);
          }
          extend(s.id);
          break;
        case "set":
          emit(`${s.name} = ${code(s.value)}`, s.id, d);
          break;
        case "change": {
          const by = s.by && s.by.type === "num" && s.by.value < 0
            ? `- ${number(-s.by.value)}`
            : `+ ${wrap(s.by, PREC["+"], true)}`;
          emit(`${s.name} = ${s.name} ${by}`, s.id, d);
          break;
        }
        case "call":
          emit(`${s.name}()`, s.id, d);
          break;
        default:
          break;
      }
    };

    (program.functions || []).forEach((f) => {
      emit(`def ${f.name}():`, f.id);
      const globals = assignedIn(f.body);
      if (globals.length) emit(`global ${globals.join(", ")}`, f.id, 1);
      block(f.body, 1, { repeatDepth: 0 });
      extend(f.id);
      emit("");
    });

    block(program.main, 0, { repeatDepth: 0 });

    while (lines.length && lines[lines.length - 1] === "") {
      lines.pop();
      lineToId.pop();
    }

    return { code: lines.join("\n") + "\n", lines, lineMap, lineToId, setupLines, headerLines };
  }

  /**
   * Problems that stop a program from running or from being valid Python:
   * bad names, missing inputs, calls to functions that don't exist.
   * @returns {Array<{id: ?string, message: string}>}
   */
  function check(program) {
    const problems = [];
    const fnNames = new Set();

    const badName = (name, kind) => {
      if (!IDENTIFIER.test(name)) {
        return `The ${kind} name "${name}" can only use letters, numbers and _, and can't start with a number.`;
      }
      if (PYTHON_KEYWORDS.has(name)) return `"${name}" is a Python word, so it can't be a ${kind} name.`;
      if (RESERVED.has(name) || /^my_counter(_\d+)?$/.test(name)) {
        return `"${name}" is already used by the robot code. Pick another ${kind} name.`;
      }
      return null;
    };

    (program.functions || []).forEach((f) => {
      const msg = badName(f.name, "function");
      if (msg) problems.push({ id: f.id, message: msg });
      else if (fnNames.has(f.name)) {
        problems.push({ id: f.id, message: `There are two functions called "${f.name}".` });
      }
      fnNames.add(f.name);
    });

    FrogAst.walk(program, (n) => {
      if (n.type === "missing") {
        problems.push({ id: n.id, message: "A block has an empty slot. Fill it in." });
      }
      if (n.type === "set" || n.type === "change" || n.type === "var") {
        const msg = badName(n.name, "variable");
        if (msg) problems.push({ id: n.id, message: msg });
        else if (fnNames.has(n.name)) {
          problems.push({ id: n.id, message: `"${n.name}" is a function name, so it can't also be a variable.` });
        }
      }
      if (n.type === "call" && !fnNames.has(n.name)) {
        problems.push({ id: n.id, message: `There's no function called "${n.name}". Add a "define function" block.` });
      }
    });

    // Report each block once
    const seen = new Set();
    return problems.filter((p) => {
      const key = `${p.id}|${p.message}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  return { generate, check, expression: code, SETUP };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = FrogPython;
}
