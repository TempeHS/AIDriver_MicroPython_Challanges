/**
 * Frog Hop - program tree ("AST")
 *
 * Blocks are turned into this plain-object tree before they run or become
 * Python, so the pond rules, interpreter and Python generator never touch
 * Blockly. Level solutions and "Fix the Frog" starters are written with the
 * builder functions below.
 *
 * Program:    { main: Statement[], functions: [{ id, name, body }] }
 * Statement:  { id, type, ... } - hop, turn, long_jump, croak, wait, repeat,
 *             forever, while, if, set, change, call, kick, stop
 * Expression: { id, type, ... } - num, text, bool, var, look, math, compare,
 *             logic, not
 * A missing input is { id, type: "missing" }.
 */

const FrogAst = (function () {
  "use strict";

  let nextId = 1;
  const newId = () => `n${nextId++}`;

  /** Wrap plain numbers, strings and booleans as expression nodes. */
  function expr(value) {
    if (typeof value === "number") return { id: newId(), type: "num", value };
    if (typeof value === "string") return { id: newId(), type: "text", value };
    if (typeof value === "boolean") return { id: newId(), type: "bool", value };
    return value;
  }

  const node = (type, props = {}) => ({ id: newId(), type, ...props });

  // ---- Builders: statements ----
  const hop = () => node("hop");
  const turn = (dir) => node("turn", { dir });
  const turnLeft = () => turn("left");
  const turnRight = () => turn("right");
  const longJump = (pads) => node("long_jump", { pads: expr(pads) });
  const croak = (value) => node("croak", { value: expr(value) });
  const wait = (seconds) => node("wait", { seconds: expr(seconds) });
  const repeat = (times, body) => node("repeat", { times: expr(times), body });
  const forever = (body) => node("forever", { body });
  const whileDo = (cond, body) => node("while", { cond: expr(cond), body });
  const ifDo = (cond, then, otherwise = null) =>
    node("if", { cond: expr(cond), then, else: otherwise });
  const set = (name, value) => node("set", { name, value: expr(value) });
  const change = (name, by) => node("change", { name, by: expr(by) });
  const call = (name) => node("call", { name });
  const kick = (right, left) =>
    node("kick", { right: expr(right), left: expr(left) });
  const stop = () => node("stop");

  // ---- Builders: expressions ----
  const num = (value) => node("num", { value });
  const text = (value) => node("text", { value });
  const bool = (value) => node("bool", { value });
  const v = (name) => node("var", { name });
  const look = () => node("look");
  const math = (op, a, b) => node("math", { op, a: expr(a), b: expr(b) });
  const compare = (op, a, b) =>
    node("compare", { op, a: expr(a), b: expr(b) });
  const and = (a, b) => node("logic", { op: "and", a: expr(a), b: expr(b) });
  const or = (a, b) => node("logic", { op: "or", a: expr(a), b: expr(b) });
  const not = (a) => node("not", { a: expr(a) });
  const missing = () => node("missing");

  /**
   * Build a program.
   * @param {Array} main Statements attached to the start block.
   * @param {Object<string, Array>} [functions] Function name -> body.
   * @returns {{main: Array, functions: Array}}
   */
  function program(main, functions = {}) {
    return {
      main,
      functions: Object.entries(functions).map(([name, body]) => ({
        id: newId(),
        name,
        body,
      })),
    };
  }

  /** Child statement lists of a statement. */
  function bodiesOf(stmt) {
    switch (stmt.type) {
      case "repeat":
      case "forever":
      case "while":
        return [stmt.body || []];
      case "if":
        return stmt.else ? [stmt.then || [], stmt.else] : [stmt.then || []];
      default:
        return [];
    }
  }

  /** Expression inputs of any node. */
  function exprsOf(n) {
    const keys = ["pads", "value", "seconds", "times", "cond", "by", "right", "left", "a", "b"];
    return keys.filter((k) => n[k] && typeof n[k] === "object").map((k) => n[k]);
  }

  /**
   * Visit every node (statements and expressions) of a program.
   * @param {{main: Array, functions: Array}} prog
   * @param {(node: object) => void} fn
   */
  function walk(prog, fn) {
    const visitExpr = (e) => {
      fn(e);
      exprsOf(e).forEach(visitExpr);
    };
    const visitList = (list) =>
      (list || []).forEach((s) => {
        fn(s);
        exprsOf(s).forEach(visitExpr);
        bodiesOf(s).forEach(visitList);
      });
    visitList(prog.main);
    (prog.functions || []).forEach((f) => {
      fn({ id: f.id, type: "def", name: f.name });
      visitList(f.body);
    });
  }

  /** Node types that are free: typed-in values, like Blockly shadow blocks. */
  const FREE_TYPES = new Set(["num", "text", "missing"]);

  /**
   * Count the blocks a program uses, for the level's block limit. Numbers and
   * text are free (they are typed into slots); the start block is free.
   * @returns {number}
   */
  function countBlocks(prog) {
    let count = 0;
    walk(prog, (n) => {
      if (!FREE_TYPES.has(n.type)) count++;
    });
    return count;
  }

  /** Set of node types used in a program (functions appear as "def"). */
  function typesUsed(prog) {
    const types = new Set();
    walk(prog, (n) => types.add(n.type));
    return types;
  }

  /** Copy of a program with every id removed, for comparing structure. */
  function stripIds(value) {
    if (Array.isArray(value)) return value.map(stripIds);
    if (value && typeof value === "object") {
      const out = {};
      for (const [k, val] of Object.entries(value)) {
        if (k !== "id") out[k] = stripIds(val);
      }
      return out;
    }
    return value;
  }

  return {
    hop,
    turn,
    turnLeft,
    turnRight,
    longJump,
    croak,
    wait,
    repeat,
    forever,
    whileDo,
    ifDo,
    set,
    change,
    call,
    kick,
    stop,
    num,
    text,
    bool,
    v,
    look,
    math,
    compare,
    and,
    or,
    not,
    missing,
    program,
    expr,
    bodiesOf,
    exprsOf,
    walk,
    countBlocks,
    typesUsed,
    stripIds,
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = FrogAst;
}
