/**
 * The AIDriver menu is the same on every main page. The pages are plain
 * HTML (no build step), so each holds a copy; this test stops the copies
 * drifting apart. Allowed differences: the bar's colour and the logo/name
 * (green and 🐸 Frog Hop on Frog Hop), which menu is marked as the current
 * page, the simulator's maze picker, and what Help opens.
 */

const fs = require("fs");
const path = require("path");
const { loadFrog } = require("../helpers/load-frog");

const appRoot = path.resolve(__dirname, "..", "..");
const PAGES = {
  "simulator.html": "challengeDropdown",
  "docs.html": "challengeDocsDropdown",
  "frog.html": "frogHopDropdown",
};

// Bar colour per page: Frog Hop is green to match its own look
const COLOURS = {
  "simulator.html": "bg-primary",
  "docs.html": "bg-primary",
  "frog.html": "bg-success",
};

// Logo name and where it links
const BRANDS = {
  "simulator.html": ["AIDriver", "index.html"],
  "docs.html": ["AIDriver", "index.html"],
  "frog.html": ["🐸Frog Hop", "frog.html"],
};

/** The page's navbar as a DOM element. */
function navOf(file) {
  const html = fs.readFileSync(path.join(appRoot, file), "utf8");
  const doc = new DOMParser().parseFromString(html, "text/html");
  return doc.querySelector("nav.navbar");
}

/** The shared part of a navbar, as comparable text. */
function sharedMenu(nav) {
  const copy = nav.cloneNode(true);
  Object.values(COLOURS).forEach((c) => copy.classList.remove(c));
  copy.querySelector(".navbar-brand").remove();
  copy.querySelectorAll("#mazeSelector").forEach((el) => el.remove());
  const menus = copy.querySelectorAll("ul.navbar-nav");
  menus[menus.length - 1].remove(); // Help: different on each page
  copy.querySelectorAll(".active").forEach((el) => el.classList.remove("active"));
  copy.querySelectorAll("[aria-current]").forEach((el) => el.removeAttribute("aria-current"));
  const walker = copy.ownerDocument.createTreeWalker(copy, 128); // comments
  const comments = [];
  while (walker.nextNode()) comments.push(walker.currentNode);
  comments.forEach((c) => c.remove());
  return copy.outerHTML.replace(/\s+/g, " ").replace(/> </g, "><").trim();
}

describe("AIDriver menu", () => {
  test("is the same on the simulator, docs and Frog Hop pages", () => {
    const [first, ...rest] = Object.keys(PAGES);
    const expected = sharedMenu(navOf(first));
    for (const file of rest) {
      expect({ file, menu: sharedMenu(navOf(file)) }).toEqual({ file, menu: expected });
    }
  });

  test.each(Object.entries(COLOURS))("%s has a %s bar", (file, colour) => {
    expect(navOf(file).classList.contains(colour)).toBe(true);
  });

  test.each(Object.entries(BRANDS))("%s shows the %s logo", (file, [name, href]) => {
    const brand = navOf(file).querySelector(".navbar-brand");
    expect(brand.textContent.replace(/\s+/g, "")).toBe(name.replace(/\s+/g, ""));
    expect(brand.getAttribute("href")).toBe(href);
  });

  test.each(Object.entries(PAGES))("%s marks its own menu as the current page", (file, id) => {
    const nav = navOf(file);
    const current = nav.querySelectorAll("[aria-current='page']");
    expect(current).toHaveLength(1);
    expect(current[0].id).toBe(id);
    expect(current[0].classList.contains("active")).toBe(true);
  });

  test("has every menu", () => {
    const labels = Array.from(navOf("frog.html").querySelectorAll(".nav-link")).map((a) => a.textContent.trim());
    expect(labels).toEqual([
      "Challenge Docs",
      "Challenge Simulator",
      "Downloads",
      "Frog Hop Blocks",
      "Flowchart tool",
      "Help",
    ]);
  });

  test("Frog Hop lists every stage, and each stage has levels", () => {
    const { FrogLevels } = loadFrog();
    const links = Array.from(navOf("frog.html").querySelectorAll("[aria-labelledby='frogHopDropdown'] a"));
    expect(links.map((a) => a.getAttribute("href"))).toEqual(
      FrogLevels.STAGES.map((s) => `frog.html?stage=${s.id}`),
    );
    links.forEach((a, i) => {
      const stage = FrogLevels.STAGES[i];
      expect(a.textContent.trim()).toBe(`Stage ${stage.id}: ${stage.title}`);
      expect(FrogLevels.inStage(stage.id).length).toBeGreaterThan(0);
    });
  });
});
