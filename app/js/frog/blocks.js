/**
 * Frog Hop - Blockly blocks
 *
 * Defines the frog's blocks, builds each level's toolbox, and converts
 * between a Blockly workspace and the program tree (ast.js):
 *   toProgram(workspace)     blocks -> program tree, for running and Python
 *   toWorkspaceJson(program) program tree -> Blockly save format, for starters
 */

const FrogBlocks = (function () {
  "use strict";

  const COLOURS = {
    moves: "#2e9d55",
    robot: "#c4552c",
    loops: "#d9820f",
    decisions: "#3d7bd9",
    eyes: "#0f9aa8",
    variables: "#d6457b",
    maths: "#5b67c9",
    croak: "#a88400",
    functions: "#8e4fc8",
    start: "#e6a800",
  };

  const num = (value) => ({ shadow: { type: "math_number", fields: { NUM: value } } });

  const DEFINITIONS = [
    {
      type: "frog_start",
      message0: "▶ when run",
      nextStatement: null,
      colour: COLOURS.start,
      tooltip: "Blocks under this one run when you press Run.",
    },
    {
      type: "frog_hop",
      message0: "hop",
      previousStatement: null,
      nextStatement: null,
      colour: COLOURS.moves,
      tooltip: "Hop one pad forward. Python: my_robot.drive_forward, hold_state(hop_time), my_robot.brake()",
    },
    {
      type: "frog_turn",
      message0: "turn %1",
      args0: [{ type: "field_dropdown", name: "DIR", options: [["left ↺", "left"], ["right ↻", "right"]] }],
      previousStatement: null,
      nextStatement: null,
      colour: COLOURS.moves,
      tooltip: "Turn a quarter turn on the spot. Python: my_robot.rotate_left or rotate_right, hold_state(turn_time), my_robot.brake()",
    },
    {
      type: "frog_long_jump",
      message0: "long jump %1 pads",
      args0: [{ type: "input_value", name: "PADS", check: "Number" }],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: COLOURS.moves,
      tooltip: "Jump this many pads forward and land on the last one.",
    },
    {
      type: "frog_kick",
      message0: "kick legs right %1 left %2",
      args0: [
        { type: "input_value", name: "RIGHT", check: "Number" },
        { type: "input_value", name: "LEFT", check: "Number" },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: COLOURS.robot,
      tooltip: "Start moving forward with these leg speeds (0-255). Python: my_robot.drive_forward(right, left)",
    },
    {
      type: "frog_wait",
      message0: "wait %1 seconds",
      args0: [{ type: "input_value", name: "SECONDS", check: "Number" }],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: COLOURS.robot,
      tooltip: "Let time pass. A kicking frog keeps moving: 1 pad per second. Python: hold_state(seconds)",
    },
    {
      type: "frog_stop",
      message0: "stop",
      previousStatement: null,
      nextStatement: null,
      colour: COLOURS.robot,
      tooltip: "Stop kicking. Python: my_robot.brake()",
    },
    {
      type: "frog_repeat",
      message0: "repeat %1 times",
      args0: [{ type: "input_value", name: "TIMES", check: "Number" }],
      message1: "%1",
      args1: [{ type: "input_statement", name: "DO" }],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: COLOURS.loops,
      tooltip: "Run the blocks inside this many times.",
    },
    {
      type: "frog_forever",
      message0: "repeat forever",
      message1: "%1",
      args1: [{ type: "input_statement", name: "DO" }],
      previousStatement: null,
      colour: COLOURS.loops,
      tooltip: "Run the blocks inside again and again. Python: while True:",
    },
    {
      type: "frog_while",
      message0: "repeat while %1",
      args0: [{ type: "input_value", name: "COND", check: "Boolean" }],
      message1: "%1",
      args1: [{ type: "input_statement", name: "DO" }],
      previousStatement: null,
      nextStatement: null,
      colour: COLOURS.loops,
      tooltip: "Keep running the blocks inside while the condition is true.",
    },
    {
      type: "frog_if",
      message0: "if %1 then",
      args0: [{ type: "input_value", name: "COND", check: "Boolean" }],
      message1: "%1",
      args1: [{ type: "input_statement", name: "THEN" }],
      previousStatement: null,
      nextStatement: null,
      colour: COLOURS.decisions,
      tooltip: "Run the blocks inside only if the condition is true.",
    },
    {
      type: "frog_if_else",
      message0: "if %1 then",
      args0: [{ type: "input_value", name: "COND", check: "Boolean" }],
      message1: "%1",
      args1: [{ type: "input_statement", name: "THEN" }],
      message2: "else",
      message3: "%1",
      args3: [{ type: "input_statement", name: "ELSE" }],
      previousStatement: null,
      nextStatement: null,
      colour: COLOURS.decisions,
      tooltip: "If the condition is true run the first blocks, otherwise run the blocks under else.",
    },
    {
      type: "frog_compare",
      message0: "%1 %2 %3",
      args0: [
        { type: "input_value", name: "A" },
        {
          type: "field_dropdown",
          name: "OP",
          options: [["<", "<"], [">", ">"], ["<=", "<="], [">=", ">="], ["==", "=="], ["!=", "!="]],
        },
        { type: "input_value", name: "B" },
      ],
      inputsInline: true,
      output: "Boolean",
      colour: COLOURS.decisions,
      tooltip: "Compare two values. == means 'is equal to' and != means 'is not equal to'.",
    },
    {
      type: "frog_logic",
      message0: "%1 %2 %3",
      args0: [
        { type: "input_value", name: "A", check: "Boolean" },
        { type: "field_dropdown", name: "OP", options: [["and", "and"], ["or", "or"]] },
        { type: "input_value", name: "B", check: "Boolean" },
      ],
      inputsInline: true,
      output: "Boolean",
      colour: COLOURS.decisions,
      tooltip: "and: both must be true. or: at least one must be true.",
    },
    {
      type: "frog_not",
      message0: "not %1",
      args0: [{ type: "input_value", name: "A", check: "Boolean" }],
      output: "Boolean",
      colour: COLOURS.decisions,
      tooltip: "True if the condition is false.",
    },
    {
      type: "frog_look",
      message0: "👀 distance ahead (mm)",
      output: "Number",
      colour: COLOURS.eyes,
      tooltip: "How far away the next log or the pond's edge is, in mm. -1 means the eyes can't see. Python: my_robot.read_distance()",
    },
    {
      type: "frog_math",
      message0: "%1 %2 %3",
      args0: [
        { type: "input_value", name: "A", check: "Number" },
        { type: "field_dropdown", name: "OP", options: [["+", "+"], ["-", "-"], ["×", "*"], ["÷", "/"]] },
        { type: "input_value", name: "B", check: "Number" },
      ],
      inputsInline: true,
      output: "Number",
      colour: COLOURS.maths,
      tooltip: "Do some maths.",
    },
    {
      type: "frog_set",
      message0: "set %1 to %2",
      args0: [
        { type: "field_variable", name: "VAR", variable: "item" },
        { type: "input_value", name: "VALUE" },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: COLOURS.variables,
      tooltip: "Store a value in a variable.",
    },
    {
      type: "frog_change",
      message0: "change %1 by %2",
      args0: [
        { type: "field_variable", name: "VAR", variable: "item" },
        { type: "input_value", name: "BY", check: "Number" },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: COLOURS.variables,
      tooltip: "Add to a variable. Python: name = name + amount",
    },
    {
      type: "frog_var",
      message0: "%1",
      args0: [{ type: "field_variable", name: "VAR", variable: "item" }],
      output: null,
      colour: COLOURS.variables,
      tooltip: "The value stored in this variable.",
    },
    {
      type: "frog_croak",
      message0: "croak %1",
      args0: [{ type: "input_value", name: "VALUE" }],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: COLOURS.croak,
      tooltip: "Say something. Python: print(...)",
    },
    {
      type: "frog_def",
      message0: "define function %1",
      args0: [{ type: "field_input", name: "NAME", text: "my_function" }],
      message1: "%1",
      args1: [{ type: "input_statement", name: "BODY" }],
      colour: COLOURS.functions,
      tooltip: "Give a group of blocks a name. Use 'call' to run them. Python: def name():",
    },
    {
      type: "frog_call",
      message0: "call %1",
      args0: [{ type: "field_input", name: "NAME", text: "my_function" }],
      previousStatement: null,
      nextStatement: null,
      colour: COLOURS.functions,
      tooltip: "Run the blocks in the function with this name. Python: name()",
    },
  ];

  /** Turn spaces into underscores as names are typed. */
  const nameValidator = (text) => text.trim().replace(/\s+/g, "_");

  let registered = false;

  /** Register the frog blocks with Blockly (safe to call more than once). */
  function register() {
    if (registered) return;
    Blockly.common.defineBlocksWithJsonArray(DEFINITIONS);
    ["frog_def", "frog_call"].forEach((type) => {
      const base = Blockly.Blocks[type].init;
      Blockly.Blocks[type].init = function () {
        base.call(this);
        this.getField("NAME").setValidator(nameValidator);
      };
    });
    registered = true;
  }

  // ---------------- Toolbox ----------------

  const SECTIONS = [
    ["Moves", ["hop", "turn_left", "turn_right", "long_jump"]],
    ["Legs", ["kick", "wait", "stop"]],
    ["Loops", ["repeat", "forever", "while"]],
    ["Decisions", ["if", "if_else", "compare", "logic", "not"]],
    ["Eyes", ["look"]],
    ["Variables", ["set", "change", "var"]],
    ["Maths", ["math"]],
    ["Croak", ["croak", "text"]],
    ["Functions", ["def", "call"]],
  ];

  /**
   * Toolbox entries for each key used in levels.js.
   * @param {object} level
   */
  function toolboxBlock(key, level) {
    const variable = (level.variables && level.variables[0]) || "item";
    const fn = (level.starter && level.starter.functions[0] && level.starter.functions[0].name) || "my_function";
    const entries = {
      hop: { type: "frog_hop" },
      turn_left: { type: "frog_turn", fields: { DIR: "left" } },
      turn_right: { type: "frog_turn", fields: { DIR: "right" } },
      long_jump: { type: "frog_long_jump", inputs: { PADS: num(2) } },
      kick: { type: "frog_kick", inputs: { RIGHT: num(200), LEFT: num(200) } },
      wait: { type: "frog_wait", inputs: { SECONDS: num(1) } },
      stop: { type: "frog_stop" },
      repeat: { type: "frog_repeat", inputs: { TIMES: num(4) } },
      forever: { type: "frog_forever" },
      while: { type: "frog_while" },
      if: { type: "frog_if" },
      if_else: { type: "frog_if_else" },
      compare: { type: "frog_compare", fields: { OP: "<" }, inputs: { B: num(300) } },
      logic: { type: "frog_logic" },
      not: { type: "frog_not" },
      look: { type: "frog_look" },
      set: { type: "frog_set", fields: { VAR: { name: variable } }, inputs: { VALUE: num(0) } },
      change: { type: "frog_change", fields: { VAR: { name: variable } }, inputs: { BY: num(1) } },
      var: { type: "frog_var", fields: { VAR: { name: variable } } },
      math: { type: "frog_math", inputs: { A: num(1), B: num(1) } },
      croak: { type: "frog_croak", inputs: { VALUE: { shadow: { type: "text", fields: { TEXT: "Ribbit!" } } } } },
      text: { type: "text", fields: { TEXT: "Ribbit!" } },
      def: { type: "frog_def", fields: { NAME: fn } },
      call: { type: "frog_call", fields: { NAME: fn } },
    };
    return entries[key];
  }

  // What students call each block, for messages
  const BLOCK_LABELS = {
    frog_start: "▶ when run",
    frog_hop: "hop",
    frog_turn: "turn",
    frog_long_jump: "long jump",
    frog_kick: "kick legs",
    frog_wait: "wait",
    frog_stop: "stop",
    frog_repeat: "repeat … times",
    frog_forever: "repeat forever",
    frog_while: "repeat while",
    frog_if: "if … then",
    frog_if_else: "if … then … else",
    frog_compare: "compare",
    frog_logic: "and / or",
    frog_not: "not",
    frog_look: "distance ahead",
    frog_set: "set … to",
    frog_change: "change … by",
    frog_var: "variable",
    frog_math: "maths",
    frog_croak: "croak",
    text: "text",
    math_number: "number",
    frog_def: "define function",
    frog_call: "call",
  };
  const blockLabel = (type) => BLOCK_LABELS[type] || type;

  /** Block types a level allows: its toolbox, plus the start block. */
  function allowedTypes(level) {
    const types = new Set(["frog_start"]);
    for (const key of level.toolbox) {
      const entry = toolboxBlock(key, level);
      if (entry) types.add(entry.type);
    }
    return types;
  }

  /**
   * Blocks in the workspace (or in the given blocks) that aren't in the level's
   * left panel. Shadow blocks (the number and text slots inside other blocks) are fine.
   */
  function disallowedBlocks(level, blocks) {
    const allowed = allowedTypes(level);
    return blocks.filter((b) => !b.isShadow() && !allowed.has(b.type));
  }

  /** All toolbox keys this file understands. */
  const TOOLBOX_KEYS = SECTIONS.flatMap(([, keys]) => keys);

  /**
   * Build the flyout toolbox for a level, grouped under labels.
   * @param {object} level
   */
  function toolboxFor(level) {
    const contents = [];
    for (const [label, keys] of SECTIONS) {
      const present = keys.filter((k) => level.toolbox.includes(k));
      if (present.length === 0) continue;
      contents.push({ kind: "label", text: label });
      if (label === "Variables") {
        contents.push({ kind: "button", text: "Make a variable", callbackKey: "FROG_NEW_VARIABLE" });
      }
      present.forEach((k) => contents.push({ kind: "block", ...toolboxBlock(k, level) }));
    }
    return { kind: "flyoutToolbox", contents };
  }

  // ---------------- Workspace -> program ----------------

  /**
   * Read the program out of a workspace.
   * @returns {{program: {main: Array, functions: Array}, problems: Array<{id: ?string, message: string}>, loose: number}}
   */
  function toProgram(workspace) {
    const problems = [];
    const all = workspace.getTopBlocks(true);
    const tops = all.filter((b) => b.isEnabled());
    const starts = tops.filter((b) => b.type === "frog_start");
    const defs = tops.filter((b) => b.type === "frog_def");
    // Blocks not under a start or function block (Blockly greys them out)
    const loose = all.filter((b) => b.type !== "frog_start" && b.type !== "frog_def").length;

    if (starts.length === 0) {
      problems.push({ id: null, message: "There's no ▶ when run block. Drag your blocks under one." });
    } else if (starts.length > 1) {
      problems.push({ id: starts[1].id, message: "There's more than one ▶ when run block. Keep just one." });
    }

    const program = {
      main: starts.length ? statements(starts[0].getNextBlock()) : [],
      functions: defs.map((b) => ({
        id: b.id,
        name: b.getFieldValue("NAME"),
        body: statements(b.getInputTargetBlock("BODY")),
      })),
    };
    return { program, problems, loose };
  }

  function statements(first) {
    const list = [];
    for (let b = first; b; b = b.getNextBlock()) {
      if (b.isEnabled()) list.push(statement(b));
    }
    return list;
  }

  const varName = (b) => b.getField("VAR").getText();

  function statement(b) {
    const id = b.id;
    const input = (name) => expression(b.getInputTargetBlock(name), id);
    switch (b.type) {
      case "frog_hop":
        return { id, type: "hop" };
      case "frog_turn":
        return { id, type: "turn", dir: b.getFieldValue("DIR") };
      case "frog_long_jump":
        return { id, type: "long_jump", pads: input("PADS") };
      case "frog_kick":
        return { id, type: "kick", right: input("RIGHT"), left: input("LEFT") };
      case "frog_wait":
        return { id, type: "wait", seconds: input("SECONDS") };
      case "frog_stop":
        return { id, type: "stop" };
      case "frog_repeat":
        return { id, type: "repeat", times: input("TIMES"), body: statements(b.getInputTargetBlock("DO")) };
      case "frog_forever":
        return { id, type: "forever", body: statements(b.getInputTargetBlock("DO")) };
      case "frog_while":
        return { id, type: "while", cond: input("COND"), body: statements(b.getInputTargetBlock("DO")) };
      case "frog_if":
        return { id, type: "if", cond: input("COND"), then: statements(b.getInputTargetBlock("THEN")), else: null };
      case "frog_if_else":
        return {
          id,
          type: "if",
          cond: input("COND"),
          then: statements(b.getInputTargetBlock("THEN")),
          else: statements(b.getInputTargetBlock("ELSE")),
        };
      case "frog_set":
        return { id, type: "set", name: varName(b), value: input("VALUE") };
      case "frog_change":
        return { id, type: "change", name: varName(b), by: input("BY") };
      case "frog_croak":
        return { id, type: "croak", value: input("VALUE") };
      case "frog_call":
        return { id, type: "call", name: b.getFieldValue("NAME") };
      default:
        return { id, type: "missing" };
    }
  }

  function expression(b, parentId) {
    if (!b || !b.isEnabled()) return { id: parentId, type: "missing" };
    const id = b.id;
    const input = (name) => expression(b.getInputTargetBlock(name), id);
    switch (b.type) {
      case "math_number":
        return { id, type: "num", value: Number(b.getFieldValue("NUM")) };
      case "text":
        return { id, type: "text", value: b.getFieldValue("TEXT") };
      case "frog_var":
        return { id, type: "var", name: varName(b) };
      case "frog_look":
        return { id, type: "look" };
      case "frog_math":
        return { id, type: "math", op: b.getFieldValue("OP"), a: input("A"), b: input("B") };
      case "frog_compare":
        return { id, type: "compare", op: b.getFieldValue("OP"), a: input("A"), b: input("B") };
      case "frog_logic":
        return { id, type: "logic", op: b.getFieldValue("OP"), a: input("A"), b: input("B") };
      case "frog_not":
        return { id, type: "not", a: input("A") };
      default:
        return { id, type: "missing" };
    }
  }

  // ---------------- Program -> workspace JSON ----------------

  /**
   * Blockly save data for a program (used for starters and tests).
   * @param {{main: Array, functions: Array}} program
   */
  function toWorkspaceJson(program) {
    const variables = new Map();
    const varField = (name) => {
      if (!variables.has(name)) variables.set(name, `var_${name}`);
      return { id: variables.get(name) };
    };

    const valueInput = (e) => {
      if (!e || e.type === "missing") return undefined;
      if (e.type === "num") return num(e.value);
      if (e.type === "text") return { shadow: { type: "text", fields: { TEXT: e.value } } };
      return { block: exprBlock(e) };
    };

    const exprBlock = (e) => {
      switch (e.type) {
        case "num":
          return { type: "math_number", fields: { NUM: e.value } };
        case "text":
          return { type: "text", fields: { TEXT: e.value } };
        case "var":
          return { type: "frog_var", fields: { VAR: varField(e.name) } };
        case "look":
          return { type: "frog_look" };
        case "math":
        case "compare":
        case "logic":
          return {
            type: `frog_${e.type}`,
            fields: { OP: e.op },
            inputs: clean({ A: valueInput(e.a), B: valueInput(e.b) }),
          };
        case "not":
          return { type: "frog_not", inputs: clean({ A: valueInput(e.a) }) };
        default:
          throw new Error(`Can't make a block for "${e.type}"`);
      }
    };

    const chain = (list) => {
      if (!list || list.length === 0) return undefined;
      const blocks = list.map(stmtBlock);
      for (let i = 0; i < blocks.length - 1; i++) blocks[i].next = { block: blocks[i + 1] };
      return { block: blocks[0] };
    };

    const stmtBlock = (s) => {
      switch (s.type) {
        case "hop":
          return { type: "frog_hop" };
        case "turn":
          return { type: "frog_turn", fields: { DIR: s.dir } };
        case "long_jump":
          return { type: "frog_long_jump", inputs: clean({ PADS: valueInput(s.pads) }) };
        case "kick":
          return { type: "frog_kick", inputs: clean({ RIGHT: valueInput(s.right), LEFT: valueInput(s.left) }) };
        case "wait":
          return { type: "frog_wait", inputs: clean({ SECONDS: valueInput(s.seconds) }) };
        case "stop":
          return { type: "frog_stop" };
        case "repeat":
          return { type: "frog_repeat", inputs: clean({ TIMES: valueInput(s.times), DO: chain(s.body) }) };
        case "forever":
          return { type: "frog_forever", inputs: clean({ DO: chain(s.body) }) };
        case "while":
          return { type: "frog_while", inputs: clean({ COND: valueInput(s.cond), DO: chain(s.body) }) };
        case "if":
          return s.else
            ? {
                type: "frog_if_else",
                inputs: clean({ COND: valueInput(s.cond), THEN: chain(s.then), ELSE: chain(s.else) }),
              }
            : { type: "frog_if", inputs: clean({ COND: valueInput(s.cond), THEN: chain(s.then) }) };
        case "set":
          return { type: "frog_set", fields: { VAR: varField(s.name) }, inputs: clean({ VALUE: valueInput(s.value) }) };
        case "change":
          return { type: "frog_change", fields: { VAR: varField(s.name) }, inputs: clean({ BY: valueInput(s.by) }) };
        case "croak":
          return { type: "frog_croak", inputs: clean({ VALUE: valueInput(s.value) }) };
        case "call":
          return { type: "frog_call", fields: { NAME: s.name } };
        default:
          throw new Error(`Can't make a block for "${s.type}"`);
      }
    };

    const start = { type: "frog_start", x: 30, y: 30 };
    const main = chain(program.main);
    if (main) start.next = main;

    let y = 30;
    const defs = (program.functions || []).map((f) => {
      const block = { type: "frog_def", x: 360, y, fields: { NAME: f.name } };
      const body = chain(f.body);
      if (body) block.inputs = { BODY: body };
      y += 200;
      return block;
    });

    const json = { blocks: { languageVersion: 0, blocks: [start, ...defs] } };
    if (variables.size) {
      json.variables = Array.from(variables, ([name, id]) => ({ name, id }));
    }
    return json;
  }

  /** Drop inputs with nothing in them. */
  function clean(inputs) {
    const out = {};
    for (const [k, v] of Object.entries(inputs)) if (v) out[k] = v;
    return out;
  }

  return {
    COLOURS,
    DEFINITIONS,
    TOOLBOX_KEYS,
    register,
    toolboxFor,
    allowedTypes,
    disallowedBlocks,
    blockLabel,
    toProgram,
    toWorkspaceJson,
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = FrogBlocks;
}
