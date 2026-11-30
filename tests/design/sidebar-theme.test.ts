import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// ARC-22: the mock-up shows the sidebar light and dark, following Firefox's
// theme, which reaches an extension page as prefers-color-scheme.
const html = () => readFileSync("docs/design/sidebar.html", "utf8");

/** The colour tokens (`--name: value`) set in the CSS block that starts at `start`. */
const tokensAfter = (css: string, start: RegExp): Set<string> => {
  const from = css.search(start);
  if (from < 0) return new Set();
  let depth = 0;
  let end = from;
  for (let i = css.indexOf("{", from); i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && --depth === 0) {
      end = i;
      break;
    }
  }
  const block = css.slice(from, end);
  return new Set([...block.matchAll(/(--[\w-]+):\s*(?:#|rgb|hsl)/g)].map((match) => match[1] ?? ""));
};

describe("docs/design/sidebar.html in light and dark", () => {
  it("declares both colour schemes", () => {
    expect(html()).toMatch(/color-scheme:\s*light dark/);
  });

  it("sets every light colour again for dark, when the browser's theme is dark", () => {
    const css = html();
    const light = tokensAfter(css, /:root\s*\{/);
    const dark = tokensAfter(css, /@media\s*\(prefers-color-scheme:\s*dark\)/);
    expect(light.size).toBeGreaterThan(0);
    expect([...light].filter((token) => !dark.has(token))).toEqual([]);
  });

  it("lets the reader switch between light and dark without changing the browser's theme", () => {
    const css = html();
    expect(css).toMatch(/<input[^>]*type="radio"[^>]*id="theme-dark"/);
    expect(css).toMatch(/<input[^>]*type="radio"[^>]*id="theme-light"/);
    const forcedDark = tokensAfter(css, /:root:has\(#theme-dark:checked\)/);
    const light = tokensAfter(css, /:root\s*\{/);
    expect([...light].filter((token) => !forcedDark.has(token))).toEqual([]);
  });
});
