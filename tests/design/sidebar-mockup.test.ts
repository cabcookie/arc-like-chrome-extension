import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { visibleWords } from "./sidebar-text";

// ARC-22: a static mock-up of the sidebar, for the owner to approve before the
// sidebar is built.
const path = "docs/design/sidebar.html";
const read = () => readFileSync(path, "utf8");

describe("docs/design/sidebar.html", () => {
  it("exists", () => {
    expect(existsSync(path)).toBe(true);
  });

  it("is static HTML and CSS: no script, nothing loaded from elsewhere", () => {
    const html = read();
    expect(html).not.toMatch(/<script\b/i);
    expect(html).not.toMatch(/\son\w+\s*=/i);
    expect(html).not.toMatch(/(?:src|href)\s*=\s*["']?(?:https?:)?\/\//i);
    expect(html).not.toMatch(/url\(\s*["']?(?:https?:)?\/\//i);
    expect(html).not.toMatch(/@import/i);
  });

  it("draws the sidebar at Firefox's default sidebar width, 18em (288 px)", () => {
    expect(read()).toMatch(/--sidebar-width:\s*288px/);
  });

  it.each([
    ["header", "the header with address field, copy and reload"],
    ["folder-nested", "a folder inside a folder"],
    ["entry-open", "a pinned entry whose tab is open"],
    ["entry-closed", "a pinned entry whose tab is closed"],
    ["entry-drifted", "a drifted pinned entry"],
    ["temporary-tabs", "the temporary tabs below the pinned entries"],
    ["space-icons", "the Space icons"],
    ["space-active", "the active Space among them"],
    ["empty", "the empty state of a fresh install"],
    ["confirm-delete-folder", "the confirmation for deleting a folder with entries"],
    ["confirm-delete-space", "the confirmation for deleting a Space"],
    ["unpin-undo", "the undo after unpinning"],
  ])("shows the state %s: %s", (state) => {
    expect(read()).toContain(`data-state="${state}"`);
  });

  it("uses nothing of Arc's name or brand in the sidebar", () => {
    for (const word of visibleWords(read())) {
      expect(word).not.toMatch(/\barc\b/i);
    }
  });
});
