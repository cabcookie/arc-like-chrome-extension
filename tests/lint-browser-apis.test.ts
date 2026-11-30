import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

// The lint rule that keeps every browser.* and chrome.* call inside the
// browser adapter (src/adapters/), as GENESIS.md's architecture asks.
const eslint = new ESLint();

async function ruleIdsFor(code: string, filePath: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).map((m) => m.ruleId ?? m.message);
}

const uses: Record<string, string> = {
  "the browser global": "browser.tabs.query({});\n",
  "the chrome global": "chrome.tabs.query({});\n",
  "globalThis.browser": "globalThis.browser.tabs.query({});\n",
  "window.chrome": "window.chrome.tabs.query({});\n",
  "WXT's browser module":
    'import { browser } from "wxt/browser";\n\nbrowser.tabs.query({});\n',
  "the WebExtension polyfill":
    'import browser from "webextension-polyfill";\n\nbrowser.tabs.query({});\n',
};

describe("the lint rule on browser APIs", () => {
  for (const [what, code] of Object.entries(uses)) {
    for (const file of [
      "src/core/example.ts",
      "src/entrypoints/background.ts",
      "src/entrypoints/sidepanel/main.ts",
    ]) {
      it(`refuses ${what} in ${file}`, async () => {
        const ids = await ruleIdsFor(code, file);
        expect(ids.some((id) => id.startsWith("no-restricted"))).toBe(true);
      });
    }

    it(`allows ${what} in the adapter`, async () => {
      const ids = await ruleIdsFor(code, "src/adapters/firefox/example.ts");
      expect(ids.filter((id) => id.startsWith("no-restricted"))).toEqual([]);
    });
  }

  it("refuses browser.* in a Svelte component outside the adapter", async () => {
    const ids = await ruleIdsFor(
      '<script lang="ts">\n  browser.tabs.query({});\n</script>\n',
      "src/entrypoints/sidepanel/Example.svelte",
    );
    expect(ids.some((id) => id.startsWith("no-restricted"))).toBe(true);
  });
});
