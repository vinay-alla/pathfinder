import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import jsxA11y from "eslint-plugin-jsx-a11y";

export default [
  { ignores: ["dist", "playwright-report", "test-results", "e2e/.out"] },
  {
    files: ["**/*.{js,jsx}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { "react-hooks": reactHooks, "react-refresh": reactRefresh, "jsx-a11y": jsxA11y },
    rules: {
      ...js.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.flatConfigs.recommended.rules,
      // Capitalised names are components used in JSX (e.g. `icon: Icon`), which core ESLint can't see
      "no-unused-vars": ["error", { varsIgnorePattern: "^[A-Z_]", argsIgnorePattern: "^[A-Z_]", ignoreRestSiblings: true }],
      "react-refresh/only-export-components": ["error", { allowConstantExport: true, allowExportNames: ["useAuth"] }],
      // Clickable overlays close on Escape too; labels wrap their controls
      "jsx-a11y/no-autofocus": "off",
      // Areas that scroll sideways have to be reachable by keyboard
      "jsx-a11y/no-noninteractive-tabindex": ["error", { tags: [], roles: ["tabpanel", "region"] }],
    },
  },
  // Tests, e2e scripts and tool configs run in Node
  {
    files: ["test/**", "e2e/**", "*.config.js"],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
];
