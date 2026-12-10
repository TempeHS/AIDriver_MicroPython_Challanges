/**
 * Load the Frog Hop modules (app/js/frog/*.js) for tests, and optionally the
 * real Blockly bundle (the same file frog.html loads from the CDN).
 */

const fs = require("fs");
const path = require("path");

const FROG_DIR = path.join(__dirname, "..", "..", "js", "frog");

/**
 * Require the Frog Hop modules, publishing each as the global name the
 * browser gives it (modules refer to each other by those names).
 * @returns {{FrogAst, FrogPond, FrogInterpreter, FrogPython, FrogLevels, FrogBlocks}}
 */
function loadFrog() {
  const mods = {};
  const load = (file, name) => {
    mods[name] = require(path.join(FROG_DIR, file));
    global[name] = mods[name];
  };
  load("ast.js", "FrogAst");
  load("pond.js", "FrogPond");
  load("interpreter.js", "FrogInterpreter");
  load("python-generator.js", "FrogPython");
  load("levels.js", "FrogLevels");
  load("blocks.js", "FrogBlocks");
  return mods;
}

let blocklyLoaded = false;

/**
 * Evaluate the Blockly bundle as a browser <script> would.
 * @returns {object} window.Blockly
 */
function loadBlockly() {
  if (!blocklyLoaded) {
    const file = path.join(__dirname, "..", "..", "node_modules", "blockly", "blockly.min.js");
    (0, eval)(fs.readFileSync(file, "utf8"));
    blocklyLoaded = true;
  }
  global.Blockly = window.Blockly;
  return window.Blockly;
}

/**
 * Run a program on every layout of a level.
 * @returns {Array<object>} One interpreter result per layout.
 */
function runOnAllLayouts(level, program) {
  return level.layouts.map((_, i) =>
    global.FrogInterpreter.runToEnd(program, new global.FrogPond(level, i), { maxSteps: level.maxSteps }),
  );
}

module.exports = { loadFrog, loadBlockly, runOnAllLayouts };
