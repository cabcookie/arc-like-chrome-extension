import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// ARC-33: light and dark follow Firefox's theme, which reaches the sidebar
// page as prefers-color-scheme; the colours are the approved mock-up's.
const css = () => readFileSync("src/entrypoints/sidepanel/sidebar.css", "utf8");
const mockup = () => readFileSync("docs/design/sidebar.html", "utf8");

/** The colour tokens (`--name: #value`) in the CSS block that starts at `start`, with their values. */
function tokens(text: string, start: RegExp): Map<string, string> {
  const from = text.search(start);
  if (from < 0) return new Map();
  let depth = 0;
  let end = from;
  for (let i = text.indexOf("{", from); i < text.length; i++) {
    if (text[i] === "{") depth++;
    if (text[i] === "}" && --depth === 0) {
      end = i;
      break;
    }
  }
  const block = text.slice(from, end);
  return new Map([...block.matchAll(/(--[\w-]+):\s*(#[\da-f]+)/gi)].map((m) => [m[1]!, m[2]!.toLowerCase()]));
}

const LIGHT = /:root\s*\{/;
const DARK = /@media\s*\(prefers-color-scheme:\s*dark\)/;

describe("the sidebar's colours", () => {
  it("declares both colour schemes", () => {
    expect(css()).toMatch(/color-scheme:\s*light dark/);
  });

  it("sets every light colour again for dark, when Firefox's theme is dark", () => {
    const light = tokens(css(), LIGHT);
    const dark = tokens(css(), DARK);
    expect(light.size).toBeGreaterThan(0);
    expect([...light.keys()].filter((token) => !dark.has(token))).toEqual([]);
  });

  it("takes each colour the mock-up has from the mock-up, light and dark", () => {
    for (const scheme of [LIGHT, DARK]) {
      const approved = tokens(mockup(), scheme);
      for (const [token, value] of tokens(css(), scheme)) {
        if (approved.has(token)) expect(value, token).toBe(approved.get(token));
      }
    }
  });
});
