/**
 * Layout Unit Tests
 * Exercises the real js/layout.js against the real simulator.html markup:
 * drag bars between panels, saved sizes, keyboard control and reset.
 */

const { loadModules } = require("../helpers/load-app");
const { SIMULATOR_BODY } = require("../helpers/simulator-page");

function gutter(key) {
  return document.querySelector(`[data-layout-gutter="${key}"]`);
}

function pointer(type, target, props) {
  const event = new MouseEvent(type, { bubbles: true, button: 0, ...props });
  target.dispatchEvent(event);
}

function stubRowWidth(width) {
  document.getElementById("layoutRow").getBoundingClientRect = () => ({ width, height: 0 });
}

describe("Layout", () => {
  let Layout;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("style");
    document.body.innerHTML = SIMULATOR_BODY;
    window.Editor = { instance: {}, resize: jest.fn() };
    ({ Layout } = loadModules(["layout.js"]));
  });

  test("page has a gutter for each adjustable size", () => {
    for (const key of ["leftColumn", "editorHeight", "debugHeight"]) {
      const el = gutter(key);
      expect(el).not.toBeNull();
      expect(el.getAttribute("role")).toBe("separator");
      expect(el.getAttribute("tabindex")).toBe("0");
    }
  });

  test("dragging the editor gutter sets the editor height", () => {
    document.getElementById("editor").getBoundingClientRect = () => ({ height: 500 });
    const el = gutter("editorHeight");

    pointer("pointerdown", el, { clientY: 100 });
    expect(document.body.classList.contains("layout-dragging")).toBe(true);
    pointer("pointermove", el, { clientY: 180 });
    pointer("pointerup", el, { clientY: 180 });

    expect(Layout.sizes.editorHeight).toBe(580);
    expect(document.documentElement.style.getPropertyValue("--layout-editor-height")).toBe("580px");
    expect(document.getElementById("editor").classList.contains("user-sized")).toBe(true);
    expect(document.body.classList.contains("layout-dragging")).toBe(false);
    expect(window.Editor.resize).toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem(Layout.STORAGE_KEY)).editorHeight).toBe(580);
  });

  test("dragging the column gutter sets the left column as a percentage", () => {
    stubRowWidth(1000);
    Layout.sizes.leftColumn = 50;
    const el = gutter("leftColumn");

    pointer("pointerdown", el, { clientX: 500 });
    pointer("pointermove", el, { clientX: 600 });
    pointer("pointerup", el, { clientX: 600 });

    expect(Layout.sizes.leftColumn).toBe(60);
    expect(document.documentElement.style.getPropertyValue("--layout-left-col")).toBe("60%");
  });

  test("sizes are clamped to their limits", () => {
    Layout.set("debugHeight", 5);
    expect(Layout.sizes.debugHeight).toBe(Layout.LIMITS.debugHeight.min);
    Layout.set("leftColumn", 99);
    expect(Layout.sizes.leftColumn).toBe(Layout.LIMITS.leftColumn.max);
  });

  test("arrow keys nudge a gutter and Home resets it", () => {
    Layout.set("debugHeight", 200);
    const el = gutter("debugHeight");

    el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    expect(Layout.sizes.debugHeight).toBe(220);
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
    expect(Layout.sizes.debugHeight).toBe(200);
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
    expect(Layout.sizes.debugHeight).toBeNull();
    expect(document.documentElement.style.getPropertyValue("--layout-debug-height")).toBe("");
  });

  test("double-click resets to the default size", () => {
    Layout.set("editorHeight", 300);
    gutter("editorHeight").dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(Layout.sizes.editorHeight).toBeNull();
    expect(document.getElementById("editor").classList.contains("user-sized")).toBe(false);
  });

  test("saved sizes are restored on load and bad values ignored", () => {
    localStorage.setItem(
      "aidriver.layout",
      JSON.stringify({ leftColumn: 45, editorHeight: "tall", debugHeight: 99999 }),
    );
    document.body.innerHTML = SIMULATOR_BODY;
    ({ Layout } = loadModules(["layout.js"]));

    expect(Layout.sizes.leftColumn).toBe(45);
    expect(Layout.sizes.editorHeight).toBeNull();
    expect(Layout.sizes.debugHeight).toBe(Layout.LIMITS.debugHeight.max);
    expect(document.documentElement.style.getPropertyValue("--layout-left-col")).toBe("45%");
  });

  test("corrupt storage falls back to defaults", () => {
    localStorage.setItem("aidriver.layout", "{not json");
    ({ Layout } = loadModules(["layout.js"]));
    expect(Layout.sizes).toEqual({ leftColumn: null, editorHeight: null, debugHeight: null });
  });
});
