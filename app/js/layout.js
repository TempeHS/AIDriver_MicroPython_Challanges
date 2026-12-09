/**
 * Adjustable simulator layout: drag bars ("gutters") between panels.
 *
 * - Column gutter: between the code column and the arena column (wide
 *   screens only, where the two sit side by side).
 * - Editor gutter: under the code editor, sets the editor height.
 * - Debug gutter: under the debug output, sets the console height.
 *
 * Sizes are saved to localStorage. Double-click a gutter to reset it.
 * Gutters are focusable separators: arrow keys move them, Home resets.
 */

const Layout = {
  STORAGE_KEY: "aidriver.layout",

  /** Limits for each size (percent of the row, or pixels). */
  LIMITS: {
    leftColumn: { min: 30, max: 75, step: 2 },
    editorHeight: { min: 120, max: 1400, step: 20 },
    debugHeight: { min: 60, max: 900, step: 20 },
  },

  /** Current sizes; null means "use the stylesheet default". */
  sizes: { leftColumn: null, editorHeight: null, debugHeight: null },

  /**
   * Wire up every gutter on the page and apply saved sizes.
   * @returns {void}
   */
  init() {
    this.load();
    this.apply();

    document.querySelectorAll("[data-layout-gutter]").forEach((gutter) => {
      const key = gutter.dataset.layoutGutter;
      if (!(key in this.LIMITS)) return;
      gutter.addEventListener("pointerdown", (e) => this.startDrag(e, gutter, key));
      gutter.addEventListener("dblclick", () => this.reset(key));
      gutter.addEventListener("keydown", (e) => this.onKey(e, key));
    });

    // Keep ACE and the arena canvas in step with their (new) sizes
    if (typeof ResizeObserver !== "undefined") {
      const editorEl = document.getElementById("editor");
      if (editorEl) {
        new ResizeObserver(() => this.notifyEditor()).observe(editorEl);
      }
      const canvasContainer = document.getElementById("canvasContainer");
      if (canvasContainer) {
        new ResizeObserver(() => {
          if (typeof window.resizeCanvas === "function") window.resizeCanvas();
        }).observe(canvasContainer);
      }
    }
  },

  /** @returns {void} */
  load() {
    try {
      const saved = JSON.parse(localStorage.getItem(this.STORAGE_KEY) || "{}");
      for (const key of Object.keys(this.sizes)) {
        const value = saved[key];
        this.sizes[key] = typeof value === "number" && isFinite(value) ? this.clamp(key, value) : null;
      }
    } catch (e) {
      // Ignore bad or unavailable storage: defaults are fine
    }
  },

  /** @returns {void} */
  save() {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.sizes));
    } catch (e) {
      // Storage may be unavailable (private mode); sizes just won't persist
    }
  },

  /**
   * @param {string} key
   * @param {number} value
   * @returns {number}
   */
  clamp(key, value) {
    const { min, max } = this.LIMITS[key];
    return Math.min(max, Math.max(min, value));
  },

  /**
   * Push the current sizes into the page as CSS custom properties.
   * @returns {void}
   */
  apply() {
    const root = document.documentElement;
    const editorEl = document.getElementById("editor");
    const { leftColumn, editorHeight, debugHeight } = this.sizes;

    if (leftColumn === null) root.style.removeProperty("--layout-left-col");
    else root.style.setProperty("--layout-left-col", `${leftColumn}%`);

    if (editorHeight === null) root.style.removeProperty("--layout-editor-height");
    else root.style.setProperty("--layout-editor-height", `${editorHeight}px`);
    // A height the user chose wins over the automatic run/gamepad shrink
    if (editorEl) editorEl.classList.toggle("user-sized", editorHeight !== null);

    if (debugHeight === null) root.style.removeProperty("--layout-debug-height");
    else root.style.setProperty("--layout-debug-height", `${debugHeight}px`);

    document.querySelectorAll("[data-layout-gutter]").forEach((gutter) => {
      const key = gutter.dataset.layoutGutter;
      const value = this.sizes[key];
      if (!(key in this.LIMITS)) return;
      gutter.setAttribute("aria-valuemin", this.LIMITS[key].min);
      gutter.setAttribute("aria-valuemax", this.LIMITS[key].max);
      if (value === null) gutter.removeAttribute("aria-valuenow");
      else gutter.setAttribute("aria-valuenow", Math.round(value));
    });
  },

  /**
   * Current size for a key, measured from the page when no size is set.
   * @param {string} key
   * @returns {number}
   */
  current(key) {
    if (this.sizes[key] !== null) return this.sizes[key];
    if (key === "leftColumn") {
      const row = document.getElementById("layoutRow");
      const col = document.getElementById("editorColumn");
      if (row && col && row.clientWidth) {
        return (col.getBoundingClientRect().width / row.getBoundingClientRect().width) * 100;
      }
      return 58.333;
    }
    const el = document.getElementById(key === "editorHeight" ? "editor" : "debugConsole");
    return el ? el.getBoundingClientRect().height : this.LIMITS[key].min;
  },

  /**
   * @param {string} key
   * @param {number} value
   * @returns {void}
   */
  set(key, value) {
    this.sizes[key] = this.clamp(key, value);
    this.apply();
  },

  /**
   * Go back to the default size for one gutter.
   * @param {string} key
   * @returns {void}
   */
  reset(key) {
    this.sizes[key] = null;
    this.apply();
    this.save();
  },

  /**
   * @param {PointerEvent} e
   * @param {HTMLElement} gutter
   * @param {string} key
   * @returns {void}
   */
  startDrag(e, gutter, key) {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();

    const horizontal = key === "leftColumn";
    const startPos = horizontal ? e.clientX : e.clientY;
    const startValue = this.current(key);
    const row = document.getElementById("layoutRow");
    const rowWidth = row ? row.getBoundingClientRect().width : window.innerWidth;

    document.body.classList.add("layout-dragging", horizontal ? "layout-dragging-x" : "layout-dragging-y");
    gutter.classList.add("active");
    if (gutter.setPointerCapture && e.pointerId !== undefined) {
      try {
        gutter.setPointerCapture(e.pointerId);
      } catch (err) {
        // Not every pointer can be captured (e.g. synthetic events)
      }
    }

    const onMove = (ev) => {
      const delta = (horizontal ? ev.clientX : ev.clientY) - startPos;
      const next = horizontal ? startValue + (delta / rowWidth) * 100 : startValue + delta;
      this.set(key, next);
    };

    const onUp = () => {
      gutter.removeEventListener("pointermove", onMove);
      gutter.removeEventListener("pointerup", onUp);
      gutter.removeEventListener("pointercancel", onUp);
      document.body.classList.remove("layout-dragging", "layout-dragging-x", "layout-dragging-y");
      gutter.classList.remove("active");
      this.save();
      this.notifyEditor();
    };

    gutter.addEventListener("pointermove", onMove);
    gutter.addEventListener("pointerup", onUp);
    gutter.addEventListener("pointercancel", onUp);
  },

  /**
   * Arrow keys nudge a focused gutter; Home resets it.
   * @param {KeyboardEvent} e
   * @param {string} key
   * @returns {void}
   */
  onKey(e, key) {
    const horizontal = key === "leftColumn";
    const back = horizontal ? "ArrowLeft" : "ArrowUp";
    const forward = horizontal ? "ArrowRight" : "ArrowDown";
    const { step } = this.LIMITS[key];

    if (e.key === back || e.key === forward) {
      e.preventDefault();
      this.set(key, this.current(key) + (e.key === forward ? step : -step));
      this.save();
      this.notifyEditor();
    } else if (e.key === "Home") {
      e.preventDefault();
      this.reset(key);
    }
  },

  /**
   * Tell ACE its container changed size.
   * @returns {void}
   */
  notifyEditor() {
    if (typeof Editor !== "undefined" && Editor.instance && typeof Editor.resize === "function") {
      Editor.resize();
    }
  },
};

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => Layout.init());
  } else {
    Layout.init();
  }
}
