/**
 * Frog Hop blocks: definitions load in the real Blockly, every level's
 * toolbox is valid, and programs survive blocks -> tree -> blocks.
 */

const { loadFrog, loadBlockly } = require("../helpers/load-frog");

const { FrogAst, FrogLevels, FrogBlocks } = loadFrog();
let Blockly;

beforeAll(() => {
  Blockly = loadBlockly();
  FrogBlocks.register();
});

/** Load save data into a fresh headless workspace. */
function workspaceFrom(json) {
  const ws = new Blockly.Workspace();
  Blockly.serialization.workspaces.load(json, ws);
  return ws;
}

describe("Block definitions", () => {
  test("every frog block type is registered", () => {
    for (const def of FrogBlocks.DEFINITIONS) {
      expect(Blockly.Blocks[def.type]).toBeDefined();
    }
  });

  test("register can be called twice", () => {
    expect(() => FrogBlocks.register()).not.toThrow();
  });

  test("function names turn spaces into underscores", () => {
    const ws = new Blockly.Workspace();
    const block = ws.newBlock("frog_def");
    block.setFieldValue("big hop", "NAME");
    expect(block.getFieldValue("NAME")).toBe("big_hop");
  });
});

describe("Toolboxes", () => {
  test.each(FrogLevels.LEVELS.map((l) => [l.id, l]))("level %i only uses known toolbox keys", (id, level) => {
    for (const key of level.toolbox) {
      expect(FrogBlocks.TOOLBOX_KEYS).toContain(key);
    }
  });

  test.each(FrogLevels.LEVELS.map((l) => [l.id, l]))("level %i toolbox blocks can be created", (id, level) => {
    const toolbox = FrogBlocks.toolboxFor(level);
    const ws = new Blockly.Workspace();
    for (const entry of toolbox.contents.filter((c) => c.kind === "block")) {
      const { kind, ...state } = entry;
      expect(() => Blockly.serialization.blocks.append(state, ws)).not.toThrow();
    }
  });

  test("toolbox shows only the level's blocks, grouped under labels", () => {
    const toolbox = FrogBlocks.toolboxFor(FrogLevels.get(1));
    expect(toolbox.contents).toEqual([
      { kind: "label", text: "Moves" },
      { kind: "block", type: "frog_hop" },
    ]);
  });

  test("variable levels get a Make a variable button", () => {
    const toolbox = FrogBlocks.toolboxFor(FrogLevels.get(10));
    expect(toolbox.contents).toContainEqual(
      expect.objectContaining({ kind: "button", callbackKey: "FROG_NEW_VARIABLE" }),
    );
  });
});

describe("Programs survive the trip through blocks", () => {
  const programs = [];
  for (const level of FrogLevels.LEVELS) {
    programs.push([`level ${level.id} solution`, level.solution]);
    if (level.starter) programs.push([`level ${level.id} starter`, level.starter]);
  }

  test.each(programs)("%s", (name, program) => {
    const ws = workspaceFrom(FrogBlocks.toWorkspaceJson(program));
    const { program: back, problems, loose } = FrogBlocks.toProgram(ws);
    expect(problems).toEqual([]);
    expect(loose).toBe(0);
    expect(FrogAst.stripIds(back)).toEqual(FrogAst.stripIds(program));
  });

  test("each solution only uses blocks from its level's toolbox", () => {
    const keyFor = (n) => {
      switch (n.type) {
        case "turn": return n.dir === "left" ? "turn_left" : "turn_right";
        case "if": return n.else ? "if_else" : "if";
        case "long_jump": return "long_jump";
        case "logic": return "logic";
        default: return n.type;
      }
    };
    const free = new Set(["num", "text", "missing"]);
    for (const level of FrogLevels.LEVELS) {
      FrogAst.walk(level.solution, (n) => {
        if (free.has(n.type)) return;
        expect({ level: level.id, key: keyFor(n), ok: level.toolbox.includes(keyFor(n)) })
          .toEqual({ level: level.id, key: keyFor(n), ok: true });
      });
    }
  });
});

describe("Reading the workspace", () => {
  test("no start block is a problem", () => {
    const ws = new Blockly.Workspace();
    ws.newBlock("frog_hop");
    const { problems, loose } = FrogBlocks.toProgram(ws);
    expect(problems[0].message).toMatch(/when run/);
    expect(loose).toBe(1);
  });

  test("two start blocks is a problem", () => {
    const ws = new Blockly.Workspace();
    ws.newBlock("frog_start");
    ws.newBlock("frog_start");
    expect(FrogBlocks.toProgram(ws).problems[0].message).toMatch(/more than one/);
  });

  test("an empty slot becomes a missing node with the parent's id", () => {
    const ws = workspaceFrom({
      blocks: { languageVersion: 0, blocks: [{ type: "frog_start", next: { block: { type: "frog_while", id: "w1" } } }] },
    });
    const { program } = FrogBlocks.toProgram(ws);
    expect(program.main[0].cond).toEqual({ id: "w1", type: "missing" });
  });

  test("disabled blocks are skipped", () => {
    const ws = workspaceFrom(FrogBlocks.toWorkspaceJson(FrogAst.program([FrogAst.hop(), FrogAst.turnLeft()])));
    const turn = ws.getAllBlocks(false).find((b) => b.type === "frog_turn");
    turn.setDisabledReason(true, "test");
    expect(FrogBlocks.toProgram(ws).program.main.map((s) => s.type)).toEqual(["hop"]);
  });
});

describe("Only the level's blocks may be used", () => {
  const levelCases = FrogLevels.LEVELS.map((l) => [l.id, l.title, l]);

  test.each(levelCases)("level %i (%s): the solution only uses blocks from the left panel", (_id, _t, level) => {
    const ws = workspaceFrom(FrogBlocks.toWorkspaceJson(level.solution));
    expect(FrogBlocks.disallowedBlocks(level, ws.getAllBlocks(false)).map((b) => b.type)).toEqual([]);
  });

  test.each(levelCases.filter(([, , l]) => l.starter))("level %i (%s): the starter only uses blocks from the left panel", (_id, _t, level) => {
    const ws = workspaceFrom(FrogBlocks.toWorkspaceJson(level.starter));
    expect(FrogBlocks.disallowedBlocks(level, ws.getAllBlocks(false)).map((b) => b.type)).toEqual([]);
  });

  test("a block from a later level is caught", () => {
    const level = FrogLevels.get(5); // hop and repeat only
    const later = FrogLevels.get(8).solution; // uses repeat forever and turns
    const ws = workspaceFrom(FrogBlocks.toWorkspaceJson(later));
    const types = new Set(FrogBlocks.disallowedBlocks(level, ws.getAllBlocks(false)).map((b) => b.type));
    expect(types).toEqual(new Set(["frog_forever", "frog_turn"]));
  });

  test("number and text slots inside blocks are always fine", () => {
    const level = FrogLevels.get(5);
    const ws = workspaceFrom(FrogBlocks.toWorkspaceJson(level.solution));
    expect(ws.getAllBlocks(false).some((b) => b.type === "math_number")).toBe(true);
    expect(FrogBlocks.disallowedBlocks(level, ws.getAllBlocks(false))).toEqual([]);
  });

  test("the start block is always allowed", () => {
    expect(FrogBlocks.allowedTypes(FrogLevels.get(1)).has("frog_start")).toBe(true);
  });

  test("blocks are named the way students see them", () => {
    expect(FrogBlocks.blockLabel("frog_forever")).toBe("repeat forever");
    expect(FrogBlocks.blockLabel("frog_look")).toBe("distance ahead");
  });
});
