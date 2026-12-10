/**
 * Frog Hop - page controller
 *
 * Wires the Blockly workspace, the pond and the Python panel together:
 * loading levels, running and stepping programs, checking every layout of
 * a level, stars, hints, and saving each level's blocks.
 *
 * URL: frog.html?level=12 opens a level; frog.html?stage=4 opens a stage's
 * first level (the challenge docs link to stages).
 */

const FrogApp = (function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const state = {
    level: null,
    workspace: null,
    python: null, // ACE editor
    renderer: null,
    generated: null, // Last FrogPython.generate result
    displayOffset: 0, // Python lines hidden above the panel (setup)
    nextLayout: 0,
    hintsShown: 0,
    running: false,
    stepping: false,
    stepResolve: null,
    stopRequested: false,
    loading: false,
    markers: [],
    highlightedId: null,
  };

  // ---------------- Setup ----------------

  function init() {
    FrogBlocks.register();
    state.renderer = new FrogRenderer($("pond"));
    initPython();
    initWorkspace();
    initLevelSelect();
    initControls();
    initGutters();
    updateTotalStars();
    loadLevel(startingLevel());
  }

  function startingLevel() {
    const params = new URLSearchParams(window.location.search);
    if (params.has("level") && FrogLevels.get(params.get("level"))) return Number(params.get("level"));
    if (params.has("stage")) {
      const first = FrogLevels.inStage(params.get("stage"))[0];
      if (first) return first.id;
    }
    const last = FrogProgress.lastLevel();
    return last && FrogLevels.get(last) ? last : 1;
  }

  function initPython() {
    const editor = ace.edit("pythonEditor");
    editor.setTheme("ace/theme/monokai");
    editor.session.setMode("ace/mode/python");
    editor.setOptions({
      readOnly: true,
      fontSize: "14px",
      fontFamily: "'DejaVu Sans Mono', Menlo, Consolas, 'Liberation Mono', monospace",
      showPrintMargin: false,
      highlightActiveLine: false,
      // AIDriver lines are long; wrap them (numbers stay one per real line)
      wrap: true,
      indentedSoftWrap: true,
    });
    editor.renderer.$cursorLayer.element.style.display = "none";
    // Clicking a line selects the block that wrote it
    editor.on("click", () => {
      const row = editor.getCursorPosition().row;
      const id = idForRow(row);
      const block = id && state.workspace.getBlockById(id);
      if (block && !state.running) block.select();
    });
    state.python = editor;
  }

  function initWorkspace() {
    const theme = Blockly.Theme.defineTheme("frogDark", {
      name: "frogDark",
      base: Blockly.Themes.Classic,
      componentStyles: {
        workspaceBackgroundColour: "#1f2420",
        toolboxBackgroundColour: "#2a302b",
        flyoutBackgroundColour: "#2a302b",
        flyoutForegroundColour: "#e8f5e9",
        flyoutOpacity: 1,
        scrollbarColour: "#5a635b",
        insertionMarkerColour: "#ffffff",
        insertionMarkerOpacity: 0.3,
        cursorColour: "#ffd54f",
      },
      fontStyle: { family: "system-ui, sans-serif", size: 12 },
    });

    state.workspace = Blockly.inject("blocklyDiv", {
      toolbox: { kind: "flyoutToolbox", contents: [] },
      renderer: "zelos",
      theme,
      trashcan: true,
      // Only one "when run" block, and it can't be deleted (see lockStart)
      maxInstances: { frog_start: 1 },
      sounds: false,
      zoom: { controls: true, wheel: false, startScale: 0.75, maxScale: 2, minScale: 0.4 },
      move: { scrollbars: true, drag: true, wheel: true },
      grid: { spacing: 24, length: 2, colour: "#343b35", snap: true },
    });

    state.workspace.registerButtonCallback("FROG_NEW_VARIABLE", (button) => {
      Blockly.Variables.createVariableButtonHandler(button.getTargetWorkspace());
    });
    state.workspace.addChangeListener(Blockly.Events.disableOrphans);
    state.workspace.addChangeListener(onWorkspaceChange);

    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(() => Blockly.svgResize(state.workspace)).observe($("blocklyDiv"));
      new ResizeObserver(() => state.python.resize()).observe($("pythonEditor"));
    }
  }

  function initLevelSelect() {
    const select = $("levelSelect");
    select.innerHTML = "";
    for (const stage of FrogLevels.STAGES) {
      const group = document.createElement("optgroup");
      group.label = `Stage ${stage.id}: ${stage.title}`;
      for (const level of FrogLevels.inStage(stage.id)) {
        const opt = document.createElement("option");
        opt.value = level.id;
        opt.textContent = `${level.id}. ${level.title} ${starText(FrogProgress.stars(level.id), true)}`;
        group.appendChild(opt);
      }
      select.appendChild(group);
    }
    select.addEventListener("change", () => loadLevel(Number(select.value)));
  }

  function initControls() {
    $("btnRun").addEventListener("click", () => run(false));
    $("btnStep").addEventListener("click", () => step());
    $("btnReset").addEventListener("click", () => resetPond());
    $("btnTryAgain").addEventListener("click", () => resetPond());
    $("btnNextLevel").addEventListener("click", () => goTo(FrogLevels.next(state.level.id)));
    $("btnPrev").addEventListener("click", () => goTo(FrogLevels.prev(state.level.id)));
    $("btnNext").addEventListener("click", () => goTo(FrogLevels.next(state.level.id)));
    $("btnHint").addEventListener("click", showHint);
    $("btnInstructions").addEventListener("click", showInstructions);
    $("btnResetBlocks").addEventListener("click", resetBlocks);
    $("btnCopyPython").addEventListener("click", copyPython);
    $("showSetup").addEventListener("change", () => updatePython());
    $("speedSelect").addEventListener("change", (e) => state.renderer.setSpeed(Number(e.target.value)));

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        run(false);
      }
    });
  }

  // ---------------- Levels ----------------

  function goTo(level) {
    if (level) loadLevel(level.id);
  }

  function loadLevel(id) {
    stopRun();
    const level = FrogLevels.get(id);
    state.level = level;
    state.nextLayout = 0;
    state.hintsShown = 0;
    FrogProgress.setLastLevel(level.id);

    const url = new URL(window.location.href);
    url.searchParams.delete("stage");
    url.searchParams.set("level", level.id);
    window.history.replaceState(null, "", url);

    const stage = FrogLevels.stage(level.stage);
    $("levelSelect").value = String(level.id);
    $("levelStage").textContent = `Stage ${stage.id}: ${stage.title} · prepares for ${stage.prepares}`;
    $("levelTask").textContent = level.task;
    fillInstructions(level);
    $("hintText").classList.add("d-none");
    $("hintText").textContent = "";
    $("btnHint").disabled = !level.hints || level.hints.length === 0;
    $("btnPrev").disabled = !FrogLevels.prev(level.id);
    $("btnNext").disabled = !FrogLevels.next(level.id);
    $("pythonNote").textContent = level.pythonNote || "";
    $("showSetup").checked = !!level.showSetup;
    updateStars();
    hideResult();
    clearCroaks();

    loadBlocks(level, FrogProgress.loadWorkspace(level.id));
    resetPond();

    // First visit: open the instructions
    if (!FrogProgress.seenInstructions(level.id)) {
      FrogProgress.markInstructionsSeen(level.id);
      showInstructions();
    }
  }

  function fillInstructions(level) {
    $("levelInfoTitle").textContent = `Level ${level.id}: ${level.title}`;
    $("levelInfoGoal").textContent = `Goal: ${level.task}`;
    const explain = $("levelInfoExplain");
    explain.innerHTML = "";
    level.explain.forEach((text) => {
      const para = document.createElement("p");
      para.textContent = text;
      explain.appendChild(para);
    });
    const steps = $("levelInfoSteps");
    steps.innerHTML = "";
    level.steps.forEach((text) => {
      const item = document.createElement("li");
      item.textContent = text;
      steps.appendChild(item);
    });
  }

  function showInstructions() {
    if (typeof bootstrap === "undefined") return;
    bootstrap.Modal.getOrCreateInstance($("levelInfo")).show();
  }

  /** Default blocks for a level: its starter, or an empty start block. */
  function starterJson(level) {
    return FrogBlocks.toWorkspaceJson(level.starter || FrogAst.program([]));
  }

  function loadBlocks(level, saved) {
    const ws = state.workspace;
    state.loading = true;
    Blockly.Events.disable();
    try {
      ws.clear();
      ws.updateToolbox(FrogBlocks.toolboxFor(level));
      try {
        Blockly.serialization.workspaces.load(saved || starterJson(level), ws, { recordUndo: false });
      } catch (err) {
        console.warn("[Frog] Saved blocks couldn't be loaded; using the starter.", err);
        Blockly.serialization.workspaces.load(starterJson(level), ws, { recordUndo: false });
      }
      const vars = ws.getVariableMap();
      for (const name of level.variables || []) {
        if (!vars.getVariable(name)) vars.createVariable(name);
      }
      lockStart(ws);
      // The bin belongs to this level: don't carry blocks over from the last one
      if (ws.trashcan) ws.trashcan.emptyContents();
    } finally {
      Blockly.Events.enable();
      state.loading = false;
    }
    // Starters are laid out in a tidy column; saved blocks stay where they were
    if (!saved) ws.cleanUp();
    ws.clearUndo();
    ws.scrollCenter();
    updatePython();
  }

  /** Make sure there's a "when run" block, and that it can't be deleted. */
  function lockStart(ws) {
    let starts = ws.getBlocksByType("frog_start", false);
    if (starts.length === 0) {
      const block = ws.newBlock("frog_start");
      block.initSvg();
      block.render();
      block.moveBy(30, 30);
      starts = [block];
    }
    starts[0].setDeletable(false);
  }

  function resetBlocks() {
    if (!window.confirm("Put this level's blocks back to how they started? Your blocks will be lost.")) return;
    FrogProgress.clearWorkspace(state.level.id);
    loadBlocks(state.level, null);
    resetPond();
  }

  // ---------------- Blocks -> Python ----------------

  let changeTimer = null;

  function onWorkspaceChange(event) {
    if (state.loading) return;
    if (event.type === Blockly.Events.SELECTED) {
      if (!state.running) highlightPython(event.newElementId, "range");
      return;
    }
    if (event.isUiEvent) return;
    clearTimeout(changeTimer);
    changeTimer = setTimeout(applyChanges, 150);
  }

  /** Save the blocks and refresh the Python. */
  function applyChanges() {
    clearTimeout(changeTimer);
    changeTimer = null;
    FrogProgress.saveWorkspace(state.level.id, Blockly.serialization.workspaces.save(state.workspace));
    updatePython();
  }

  function readProgram() {
    return FrogBlocks.toProgram(state.workspace);
  }

  function updatePython() {
    const { program, loose } = readProgram();
    const gen = FrogPython.generate(program);
    state.generated = gen;

    let code = gen.code;
    state.displayOffset = 0;
    if (!$("showSetup").checked) {
      const body = gen.lines.slice(gen.setupLines);
      code = ["# (robot setup hidden)", ...body].join("\n") + "\n";
      state.displayOffset = gen.setupLines - 1;
    }
    state.python.setValue(code, -1);
    clearPythonMarkers();

    const count = FrogAst.countBlocks(program);
    const t = FrogLevels.starTargets(state.level);
    const el = $("blockCount");
    el.textContent = `${count} block${count === 1 ? "" : "s"} · ★★★ at ${t.three} · ★★ at ${t.two}`;
    el.title = "Stars when the frog wins: ★★★ at the first number of blocks or fewer, ★★ at the second, ★ for any other win. Hints never cost stars.";
    el.classList.toggle("over", count > t.three);
    if (loose) el.textContent += ` · ${loose} not attached`;
  }

  /** Map an ACE row (0-based) to the block id that wrote it. */
  function idForRow(row) {
    if (!state.generated) return null;
    return state.generated.lineToId[row + state.displayOffset] || null;
  }

  function clearPythonMarkers() {
    const session = state.python.session;
    state.markers.forEach((m) => session.removeMarker(m));
    state.markers = [];
  }

  /**
   * Highlight the Python for a block.
   * @param {?string} id Block id.
   * @param {"lines"|"range"} mode "lines": the block's own lines (running);
   *   "range": everything the block wrote, children included (selected).
   */
  function highlightPython(id, mode) {
    clearPythonMarkers();
    if (!id || !state.generated) return;
    const info = state.generated.lineMap[id];
    if (!info) return;
    const Range = ace.require("ace/range").Range;
    const rows =
      mode === "range"
        ? Array.from({ length: info.end - info.start + 1 }, (_, i) => info.start + i)
        : info.lines;
    const session = state.python.session;
    let first = null;
    rows.forEach((line) => {
      const row = line - 1 - state.displayOffset;
      if (row < 0) return;
      if (first === null) first = row;
      state.markers.push(
        session.addMarker(new Range(row, 0, row, 1), mode === "range" ? "py-selected" : "py-running", "fullLine"),
      );
    });
    if (first !== null) state.python.scrollToLine(first, true, true, () => {});
  }

  // ---------------- Running ----------------

  /** Problems that stop the program running, with their blocks. */
  function problemsWith(program, problems) {
    const all = [...problems, ...FrogPython.check(program)];
    const requires = state.level.requires || [];
    if (requires.includes("def")) {
      const calls = FrogAst.typesUsed(program).has("call");
      if (program.functions.length === 0 || !calls) {
        all.push({ id: null, message: "This level needs a function: define one, then call it." });
      }
    }
    return all;
  }

  function step() {
    if (state.running) {
      if (!state.stepping) state.stepping = true;
      else if (state.stepResolve) state.stepResolve();
      return;
    }
    run(true);
  }

  async function run(stepping) {
    if (state.running) {
      // Run while stepping: carry on at full speed
      if (state.stepping && !stepping) {
        state.stepping = false;
        if (state.stepResolve) state.stepResolve();
      }
      return;
    }

    // Apply a pending edit now, so the Python matches what runs
    if (changeTimer) applyChanges();

    const level = state.level;
    const { program, problems } = readProgram();
    const issues = problemsWith(program, problems);
    if (issues.length) {
      showResult("problem", issues[0].message);
      selectBlock(issues[0].id);
      return;
    }

    const layoutIndex = state.nextLayout % level.layouts.length;
    const pond = new FrogPond(level, layoutIndex);
    state.renderer.draw(pond);
    updateLayoutBadge(layoutIndex);
    hideResult();
    clearCroaks();
    showPond();
    setRunning(true, stepping);

    const it = new FrogInterpreter(program, pond, { maxSteps: level.maxSteps }).run();
    let result = null;
    try {
      for (;;) {
        const r = it.next();
        if (r.done) {
          result = r.value;
          break;
        }
        const ev = r.value;
        if (ev.type === "step") {
          state.highlightedId = ev.id;
          state.workspace.highlightBlock(ev.id);
          highlightPython(ev.id, "lines");
          if (state.stepping) {
            await new Promise((resolve) => (state.stepResolve = resolve));
            state.stepResolve = null;
          }
        } else if (ev.type === "action") {
          ev.events.filter((e) => e.type === "croak").forEach((e) => addCroak(e.value));
          await state.renderer.play(ev.events);
        }
        if (state.stopRequested) break;
      }
    } finally {
      setRunning(false, false);
    }

    if (state.stopRequested || !result) {
      state.stopRequested = false;
      return;
    }

    if (result.status !== "won") {
      showResult("lost", result.message);
      if (result.errorId) selectBlock(result.errorId);
      return;
    }

    // Solved this pond: the program must solve every other layout too
    for (let i = 1; i < level.layouts.length; i++) {
      const j = (layoutIndex + i) % level.layouts.length;
      const other = FrogInterpreter.runToEnd(program, new FrogPond(level, j), { maxSteps: level.maxSteps });
      if (other.status !== "won") {
        state.nextLayout = j;
        showResult(
          "lost",
          `Your program worked on this pond, but not on pond ${j + 1}, where things are in different places. On pond ${j + 1}: ${other.message} Press Run to watch pond ${j + 1}.`,
        );
        return;
      }
    }

    state.nextLayout = layoutIndex + 1;
    const count = FrogAst.countBlocks(program);
    const stars = FrogLevels.starsFor(level, count);
    FrogProgress.record(level.id, stars);
    updateStars();
    updateTotalStars();
    refreshLevelOption(level.id);
    state.renderer.celebrate();

    let msg = result.message;
    if (level.layouts.length > 1) msg += ` It works on all ${level.layouts.length} ponds.`;
    // Extra blocks after the goal never run; say so (not for loops meant to go on)
    const types = FrogAst.typesUsed(program);
    if (result.stoppedEarly && !types.has("forever") && !types.has("while")) {
      msg += " The level ended when the frog got there, so blocks after that didn't run.";
    }
    if (stars < 3) {
      const t = FrogLevels.starTargets(level);
      const target = stars === 1 ? `★★ at ${t.two} blocks or fewer, ★★★ at ${t.three}` : `★★★ at ${t.three} blocks or fewer`;
      msg += ` You used ${count} blocks. Can you make it shorter? ${target}.`;
    }
    showResult("won", msg, stars);
  }

  function setRunning(running, stepping) {
    state.running = running;
    state.stepping = stepping;
    $("btnRun").innerHTML = running && stepping
      ? '<i class="bi bi-fast-forward-fill"></i> Run on'
      : '<i class="bi bi-play-fill"></i> Run';
    $("btnStep").innerHTML = running
      ? '<i class="bi bi-skip-end-fill"></i> Next step'
      : '<i class="bi bi-skip-end-fill"></i> Step';
    $("levelSelect").disabled = running;
    $("btnResetBlocks").disabled = running;
    if (typeof state.workspace.setIsReadOnly === "function") state.workspace.setIsReadOnly(running);
    if (!running) {
      state.workspace.highlightBlock(null);
      clearPythonMarkers();
    }
  }

  function stopRun() {
    if (state.running) {
      state.stopRequested = true;
      if (state.stepResolve) state.stepResolve();
    }
  }

  function resetPond() {
    stopRun();
    hideResult();
    clearCroaks();
    const index = state.nextLayout % state.level.layouts.length;
    state.renderer.draw(new FrogPond(state.level, index));
    updateLayoutBadge(index);
  }

  // ---------------- UI bits ----------------

  function selectBlock(id) {
    const block = id && state.workspace.getBlockById(id);
    if (!block) return;
    block.select();
    state.workspace.centerOnBlock(id);
  }

  function updateLayoutBadge(index) {
    const n = state.level.layouts.length;
    const badge = $("layoutBadge");
    badge.classList.toggle("d-none", n === 1);
    badge.textContent = `Pond ${index + 1} of ${n}: must work on all`;
  }

  function starText(stars, compact = false) {
    if (compact) return stars ? "★".repeat(stars) : "";
    return "★".repeat(stars) + "☆".repeat(3 - stars);
  }

  function updateStars() {
    const stars = FrogProgress.stars(state.level.id);
    $("levelStars").textContent = starText(stars);
    $("levelStars").setAttribute("aria-label", `${stars} of 3 stars`);
  }

  function updateTotalStars() {
    const total = FrogProgress.totalStars();
    $("totalStars").textContent = `★ ${total} / ${FrogLevels.LEVELS.length * 3}`;
  }

  function refreshLevelOption(id) {
    const opt = $("levelSelect").querySelector(`option[value="${id}"]`);
    const level = FrogLevels.get(id);
    if (opt) opt.textContent = `${level.id}. ${level.title} ${starText(FrogProgress.stars(id), true)}`;
  }

  function showHint() {
    const hints = state.level.hints || [];
    if (state.hintsShown < hints.length) state.hintsShown++;
    const shown = hints.slice(0, state.hintsShown).map((h, i) => `Hint ${i + 1}: ${h}`);
    $("hintText").textContent = shown.join("  ");
    $("hintText").classList.remove("d-none");
    $("btnHint").disabled = state.hintsShown >= hints.length;
  }

  const RESULT_TITLES = { won: "🎉 Level complete!", lost: "🐸 Not quite!", problem: "🧩 Check your blocks" };

  /**
   * Show the result on top of the pond: a big card for a win, a banner along
   * the bottom otherwise (so the frog stays in view).
   */
  function showResult(kind, message, stars = 0) {
    const panel = $("resultPanel");
    panel.className = `result result-${kind}`;
    $("resultTitle").textContent = RESULT_TITLES[kind];
    $("resultStars").textContent = kind === "won" ? starText(stars) : "";
    $("resultStars").setAttribute("aria-label", kind === "won" ? `${stars} of 3 stars` : "");
    $("resultText").textContent = message;
    $("btnNextLevel").classList.toggle("d-none", kind !== "won" || !FrogLevels.next(state.level.id));
    $("btnTryAgain").classList.toggle("d-none", kind === "problem");
    $("liveStatus").textContent = `${RESULT_TITLES[kind]} ${message}`;
    showPond();
    if (kind === "won") $("btnNextLevel").focus({ preventScroll: true });
  }

  /** When the panes are stacked (narrow screens), bring the pond into view. */
  function showPond() {
    const stacked = window.matchMedia && window.matchMedia("(max-width: 991.98px)").matches;
    if (stacked) $("pondWrap").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function hideResult() {
    $("resultPanel").className = "result d-none";
  }

  function clearCroaks() {
    $("croakLog").innerHTML = "";
  }

  function addCroak(value) {
    const line = document.createElement("div");
    line.textContent = `🐸 ${value}`;
    $("croakLog").appendChild(line);
    $("croakLog").scrollTop = $("croakLog").scrollHeight;
  }

  async function copyPython() {
    const code = state.generated ? state.generated.code : "";
    try {
      await navigator.clipboard.writeText(code);
      $("liveStatus").textContent = "Python copied";
      $("btnCopyPython").innerHTML = '<i class="bi bi-check2"></i> Copied';
    } catch (e) {
      $("btnCopyPython").innerHTML = '<i class="bi bi-x"></i> Copy failed';
    }
    setTimeout(() => ($("btnCopyPython").innerHTML = '<i class="bi bi-clipboard"></i> Copy'), 1500);
  }

  // ---------------- Resizable panes ----------------

  const LAYOUT_KEY = "frog.layout";
  const MIN_FRACTION = 0.15;

  function initGutters() {
    const layout = $("frogLayout");
    let sizes = [0.42, 0.3, 0.28];
    try {
      const saved = JSON.parse(localStorage.getItem(LAYOUT_KEY) || "null");
      if (Array.isArray(saved) && saved.length === 3 && saved.every((n) => typeof n === "number")) sizes = saved;
    } catch (e) {
      // Defaults are fine
    }

    const apply = () => {
      layout.style.setProperty("--frog-cols", `${sizes[0]}fr 6px ${sizes[1]}fr 6px ${sizes[2]}fr`);
    };
    const save = () => {
      try {
        localStorage.setItem(LAYOUT_KEY, JSON.stringify(sizes));
      } catch (e) {
        // Not remembered
      }
    };
    const move = (i, delta) => {
      const a = sizes[i] + delta;
      const b = sizes[i + 1] - delta;
      if (a < MIN_FRACTION || b < MIN_FRACTION) return;
      sizes[i] = a;
      sizes[i + 1] = b;
      apply();
    };

    document.querySelectorAll("[data-frog-gutter]").forEach((gutter) => {
      const i = Number(gutter.dataset.frogGutter);
      gutter.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        gutter.setPointerCapture(e.pointerId);
        let lastX = e.clientX;
        const width = layout.getBoundingClientRect().width;
        const onMove = (ev) => {
          move(i, (ev.clientX - lastX) / width);
          lastX = ev.clientX;
        };
        const onUp = () => {
          gutter.removeEventListener("pointermove", onMove);
          gutter.removeEventListener("pointerup", onUp);
          save();
        };
        gutter.addEventListener("pointermove", onMove);
        gutter.addEventListener("pointerup", onUp);
      });
      gutter.addEventListener("keydown", (e) => {
        if (e.key === "ArrowLeft") move(i, -0.02);
        else if (e.key === "ArrowRight") move(i, 0.02);
        else return;
        e.preventDefault();
        save();
      });
    });
    apply();
  }

  return { init, state, loadLevel, run, step };
})();

if (typeof document !== "undefined" && typeof Blockly !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => FrogApp.init());
}
