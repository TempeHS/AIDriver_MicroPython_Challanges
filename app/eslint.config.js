const js = require("@eslint/js");
const globals = require("globals");

module.exports = [
  {
    ignores: ["coverage/", "assets/", "vendor/", "**/node_modules/", "**/dist/"],
  },
  js.configs.recommended,
  {
    files: ["**/*.js", "**/*.cjs"],
    languageOptions: {
      ecmaVersion: 2021,
      sourceType: "module",
      globals: {
        ...globals.browser,
        ...globals.es2021,
        App: "writable",
        Editor: "readonly",
        Simulator: "readonly",
        Logger: "readonly",
        DebugPanel: "readonly",
        PythonRunner: "readonly",
        Validator: "readonly",
        Challenges: "readonly",
        Mazes: "readonly",
        Gamepad: "readonly",
        AIDriverStub: "readonly",
        Sk: "readonly",
        bootstrap: "readonly",
        ace: "readonly",
        calculateDistance: "readonly",
        updateUltrasonicDisplay: "readonly",
        module: "readonly",
        exports: "readonly",
        runCode: "readonly",
        stopExecution: "readonly",
        render: "readonly",
        SerialLink: "readonly",
        MicroPythonBoard: "readonly",
        LogViewer: "readonly",
        RobotConnection: "readonly",
        Blockly: "readonly",
        FrogAst: "readonly",
        FrogPond: "readonly",
        FrogInterpreter: "readonly",
        FrogPython: "readonly",
        FrogLevels: "readonly",
        FrogBlocks: "readonly",
        FrogRenderer: "readonly",
        FrogProgress: "readonly",
        FrogApp: "readonly",
      },
    },
    rules: {
      "no-unused-vars": [
        "warn",
        { args: "none", caughtErrors: "none", ignoreRestSiblings: true },
      ],
      "no-undef": "error",
      "no-console": "off",
      "no-case-declarations": "off",
    },
  },
  {
    files: ["tests/**/*.js"],
    languageOptions: {
      globals: {
        ...globals.jest,
        ...globals.node,
        App: "readonly",
      },
    },
  },
  {
    files: ["**/*.config.js", "**/*.cjs"],
    languageOptions: {
      globals: globals.node,
    },
  },
];
