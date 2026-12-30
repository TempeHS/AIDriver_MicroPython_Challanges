const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const glob = require("glob");
const { HTMLHint } = require("htmlhint");

jest.setTimeout(60000);

const appRoot = path.resolve(__dirname, "..", "..");
const htmlHintConfigPath = path.join(appRoot, ".htmlhintrc");
const htmlHintConfig = fs.existsSync(htmlHintConfigPath)
  ? JSON.parse(fs.readFileSync(htmlHintConfigPath, "utf8"))
  : {};

const globOptions = {
  cwd: appRoot,
  absolute: true,
  nodir: true,
  ignore: ["node_modules/**", "coverage/**", "assets/**", "lcov-report/**"],
};

describe("Static validation", () => {
  // ESLint 10 uses dynamic import(), which Jest's sandbox blocks, so run its CLI
  test("JavaScript files pass ESLint", () => {
    const eslintBin = path.join(
      path.dirname(require.resolve("eslint/package.json")),
      "bin",
      "eslint.js",
    );
    const result = spawnSync(
      process.execPath,
      [eslintBin, "--quiet", "--no-color", "."],
      { cwd: appRoot, encoding: "utf8" },
    );

    if (result.status !== 0) {
      throw new Error(
        `ESLint reported errors\n${result.stdout}${result.stderr}`,
      );
    }
  });

  test("HTML files pass HTMLHint", () => {
    const htmlFiles = glob.sync("**/*.html", globOptions);
    const failures = [];

    htmlFiles.forEach((file) => {
      const source = fs.readFileSync(file, "utf8");
      const messages = HTMLHint.verify(source, htmlHintConfig);

      if (messages.length > 0) {
        const relativePath = path.relative(appRoot, file);
        const formatted = messages
          .map((msg) => `${relativePath}:${msg.line}:${msg.col} ${msg.message}`)
          .join("\n");
        failures.push(formatted);
      }
    });

    if (failures.length > 0) {
      throw new Error(`HTMLHint reported errors\n${failures.join("\n\n")}`);
    }
  });
});
