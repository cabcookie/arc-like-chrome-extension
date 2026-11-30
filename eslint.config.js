// Lint for the whole repository. Its one architectural rule: only the browser
// adapter (src/adapters/) may reach browser.* or chrome.* (GENESIS.md,
// "Architecture and stack"), so the core stays testable without a browser.

import js from "@eslint/js";
import svelte from "eslint-plugin-svelte";
import globals from "globals";
import ts from "typescript-eslint";

const ADAPTERS = ["src/adapters/**"];

const onlyInAdapter =
  "Only the browser adapter in src/adapters/ may call browser APIs; go through the BrowserAdapter interface.";

const browserApiRules = {
  "no-restricted-globals": [
    "error",
    { name: "browser", message: onlyInAdapter },
    { name: "chrome", message: onlyInAdapter },
  ],
  "no-restricted-properties": [
    "error",
    ...["globalThis", "window", "self"].flatMap((object) =>
      ["browser", "chrome"].map((property) => ({
        object,
        property,
        message: onlyInAdapter,
      })),
    ),
  ],
  "no-restricted-imports": [
    "error",
    {
      paths: [
        { name: "wxt/browser", message: onlyInAdapter },
        { name: "@wxt-dev/browser", message: onlyInAdapter },
        { name: "webextension-polyfill", message: onlyInAdapter },
      ],
    },
  ],
};

export default ts.config(
  // spikes/ holds throwaway experiment code outside the build, so lint does not apply.
  { ignores: [".output/", ".wxt/", "dist/", "node_modules/", "spikes/", "web-ext-artifacts/"] },
  js.configs.recommended,
  ...ts.configs.recommended,
  ...svelte.configs.recommended,
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
  },
  {
    files: ["**/*.svelte", "**/*.svelte.ts"],
    languageOptions: {
      parserOptions: { parser: ts.parser, extraFileExtensions: [".svelte"] },
    },
  },
  {
    files: ["src/**/*.{ts,svelte}"],
    ignores: ADAPTERS,
    rules: browserApiRules,
  },
);
