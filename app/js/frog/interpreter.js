/**
 * Frog Hop - interpreter
 *
 * Runs a program tree (see ast.js) against a FrogPond. `run()` is a
 * generator, so the page can animate each action, pause for step mode, and
 * stop at any time. It yields:
 *   { type: "step", id }           before each statement runs
 *   { type: "action", id, events } after the frog does something
 * and returns { status, message, error, errorId } when it ends.
 *
 * The rules follow Python's, so the frog behaves the way the generated
 * AIDriver Python would: variables must be set before use, repeat counts
 * up from 0 while the counter is below the number, and so on.
 */

const FrogInterpreter = (function () {
  "use strict";

  const DEFAULT_MAX_STEPS = 1000;
  const MAX_DEPTH = 50;

  /** A mistake in the program, shown to the student with its block. */
  class FrogError extends Error {
    constructor(message, id) {
      super(message);
      this.id = id;
    }
  }

  /** Thrown to unwind the program once the pond says the level is over. */
  class Halt extends Error {}

  function formatValue(value) {
    if (value === true) return "True";
    if (value === false) return "False";
    if (typeof value === "number" && !Number.isInteger(value)) {
      return String(Math.round(value * 1e6) / 1e6);
    }
    return String(value);
  }

  /**
   * @param {{main: Array, functions: Array}} program
   * @param {FrogPond} pond
   * @param {{maxSteps?: number}} [options]
   */
  function Interpreter(program, pond, options = {}) {
    this.program = program;
    this.pond = pond;
    this.maxSteps = options.maxSteps || DEFAULT_MAX_STEPS;
    this.steps = 0;
    this.depth = 0;
    this.vars = new Map();
    this.leftOver = false; // Set when the run ends with work still to do
    this.typesRun = new Set(); // Structures that actually ran (for a level's "Must use")
    this.functions = new Map();
    (program.functions || []).forEach((f) => this.functions.set(f.name, f));
  }

  Interpreter.FrogError = FrogError;
  Interpreter.formatValue = formatValue;

  Interpreter.prototype.run = function* () {
    try {
      yield* this.block(this.program.main);
      this.pond.finish();
    } catch (err) {
      if (err instanceof FrogError) {
        this.pond.lose(err.message);
        return this.result(err);
      }
      if (!(err instanceof Halt)) throw err;
    }
    return this.result(null);
  };

  Interpreter.prototype.result = function (error) {
    return {
      status: this.pond.status,
      message: this.pond.message,
      error: error ? error.message : null,
      errorId: error ? error.id : null,
      steps: this.steps,
      // Won with blocks (or loop repeats) still to run
      stoppedEarly: this.pond.status === "won" && this.leftOver,
      typesRun: this.typesRun,
    };
  };

  /** Count a step; end the run when the frog gets tired. */
  Interpreter.prototype.tick = function () {
    this.steps++;
    if (this.steps > this.maxSteps) {
      this.pond.tired();
      throw new Halt();
    }
  };

  Interpreter.prototype.checkOver = function () {
    if (this.pond.isOver()) throw new Halt();
  };

  Interpreter.prototype.block = function* (list) {
    const stmts = list || [];
    for (let i = 0; i < stmts.length; i++) {
      try {
        yield* this.statement(stmts[i]);
      } catch (err) {
        if (err instanceof Halt && i < stmts.length - 1) this.leftOver = true;
        throw err;
      }
    }
  };

  /** Run a loop body; note if the run ends while more repeats were due. */
  Interpreter.prototype.loopBody = function* (body, moreToCome) {
    try {
      yield* this.block(body);
    } catch (err) {
      if (err instanceof Halt && moreToCome()) this.leftOver = true;
      throw err;
    }
  };

  Interpreter.prototype.act = function* (id, events) {
    yield { type: "action", id, events };
    this.checkOver();
  };

  Interpreter.prototype.statement = function* (s) {
    this.tick();
    this.typesRun.add(s.type);
    yield { type: "step", id: s.id };

    switch (s.type) {
      case "hop":
        yield* this.act(s.id, this.pond.hop());
        break;

      case "turn":
        yield* this.act(s.id, this.pond.turn(s.dir));
        break;

      case "long_jump": {
        const pads = yield* this.number(s.pads, "long jump");
        if (!Number.isInteger(pads) || pads < 1) {
          throw new FrogError("Long jump needs a whole number of pads, 1 or more.", s.id);
        }
        yield* this.act(s.id, this.pond.jump(pads));
        break;
      }

      case "croak": {
        const value = yield* this.value(s.value);
        yield* this.act(s.id, this.pond.croak(formatValue(value)));
        break;
      }

      case "wait": {
        const seconds = yield* this.number(s.seconds, "wait");
        yield* this.act(s.id, this.pond.wait(seconds));
        break;
      }

      case "kick": {
        const right = yield* this.number(s.right, "kick legs");
        const left = yield* this.number(s.left, "kick legs");
        for (const speed of [right, left]) {
          if (speed < 0 || speed > 255) {
            throw new FrogError(`Leg speeds go from 0 to 255, not ${formatValue(speed)}.`, s.id);
          }
        }
        yield* this.act(s.id, this.pond.kick(right, left));
        break;
      }

      case "stop":
        yield* this.act(s.id, this.pond.stop());
        break;

      case "repeat": {
        const times = yield* this.number(s.times, "repeat");
        let counter = 0;
        while (counter < times) {
          yield* this.loopBody(s.body, () => counter + 1 < times);
          counter++;
          this.tick();
        }
        break;
      }

      case "forever":
        for (;;) {
          yield* this.loopBody(s.body, () => true);
          this.tick();
        }

      case "while":
        while (yield* this.truthy(s.cond)) {
          yield* this.block(s.body);
          this.tick();
        }
        break;

      case "if":
        if (yield* this.truthy(s.cond)) {
          yield* this.block(s.then);
        } else if (s.else) {
          yield* this.block(s.else);
        }
        break;

      case "set":
        this.vars.set(s.name, yield* this.value(s.value));
        break;

      case "change": {
        const current = this.readVar(s.name, s.id);
        if (typeof current !== "number") {
          throw new FrogError(`"${s.name}" isn't a number, so it can't be changed by an amount.`, s.id);
        }
        this.vars.set(s.name, current + (yield* this.number(s.by, "change")));
        break;
      }

      case "call": {
        const fn = this.functions.get(s.name);
        if (!fn) throw new FrogError(`There's no function called "${s.name}".`, s.id);
        if (this.depth >= MAX_DEPTH) {
          throw new FrogError(`"${s.name}" keeps calling itself and never stops.`, s.id);
        }
        this.depth++;
        this.typesRun.add("def");
        try {
          yield* this.block(fn.body);
        } finally {
          this.depth--;
        }
        break;
      }

      case "missing":
        throw new FrogError("A block has an empty slot. Fill it in.", s.id);

      default:
        throw new FrogError(`Unknown block "${s.type}".`, s.id);
    }
  };

  Interpreter.prototype.readVar = function (name, id) {
    if (!this.vars.has(name)) {
      throw new FrogError(`"${name}" doesn't have a value yet. Set it before you use it.`, id);
    }
    return this.vars.get(name);
  };

  Interpreter.prototype.number = function* (e, what) {
    const value = yield* this.value(e);
    if (typeof value !== "number" || Number.isNaN(value)) {
      throw new FrogError(`"${what}" needs a number, not ${formatValue(value)}.`, e ? e.id : null);
    }
    return value;
  };

  Interpreter.prototype.truthy = function* (e) {
    const value = yield* this.value(e);
    return !!value;
  };

  Interpreter.prototype.value = function* (e) {
    if (!e || e.type === "missing") {
      throw new FrogError("A block has an empty slot. Fill it in.", e ? e.id : null);
    }
    this.typesRun.add(e.type);
    switch (e.type) {
      case "num":
      case "text":
      case "bool":
        return e.value;
      case "var":
        return this.readVar(e.name, e.id);
      case "look": {
        const { value, events } = this.pond.look();
        yield* this.act(e.id, events);
        return value;
      }
      case "math": {
        const a = yield* this.number(e.a, e.op);
        const b = yield* this.number(e.b, e.op);
        if (e.op === "+") return a + b;
        if (e.op === "-") return a - b;
        if (e.op === "*") return a * b;
        if (b === 0) throw new FrogError("You can't divide by zero.", e.id);
        return a / b;
      }
      case "compare": {
        const a = yield* this.value(e.a);
        const b = yield* this.value(e.b);
        switch (e.op) {
          case "<": return a < b;
          case ">": return a > b;
          case "<=": return a <= b;
          case ">=": return a >= b;
          case "==": return a === b;
          case "!=": return a !== b;
        }
        throw new FrogError(`Unknown comparison "${e.op}".`, e.id);
      }
      case "logic": {
        // Short-circuit, like Python
        const a = yield* this.truthy(e.a);
        if (e.op === "and") return a ? yield* this.truthy(e.b) : false;
        return a ? true : yield* this.truthy(e.b);
      }
      case "not":
        return !(yield* this.truthy(e.a));
      default:
        throw new FrogError(`Unknown block "${e.type}".`, e.id);
    }
  };

  /**
   * Run a program to the end without animation.
   * @returns {{status: string, message: string, error: ?string, errorId: ?string, steps: number, pond: FrogPond}}
   */
  Interpreter.runToEnd = function (program, pond, options) {
    const it = new Interpreter(program, pond, options).run();
    let r = it.next();
    while (!r.done) r = it.next();
    return { ...r.value, pond };
  };

  return Interpreter;
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = FrogInterpreter;
}
