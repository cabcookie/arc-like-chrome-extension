import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { tableWords, visibleWords } from "./sidebar-text";

// ARC-22: every word the sidebar mock-up shows is listed in one table, so the
// owner approves the wording in one place.
const html = () => readFileSync("docs/design/sidebar.html", "utf8");
const markdownPath = "docs/design/sidebar.md";
const table = () => tableWords(readFileSync(markdownPath, "utf8"));

describe("visibleWords", () => {
  it("keeps the sidebar's words, with inline tags inside one sentence", () => {
    expect(visibleWords('<p>Press <kbd>⌘D</kbd> to pin.</p><button title="Reload">x</button>')).toEqual([
      "Press ⌘D to pin.",
      "Reload",
      "x",
    ]);
  });

  it("leaves out sample data, notes for the reader, styles and SVG", () => {
    const words = visibleWords(
      '<title>T</title><style>a{}</style><span data-sample title="Work">W</span>' +
        '<figcaption data-annotation><b>Note</b></figcaption><svg aria-label="x"><path d=""/></svg><p>Kept</p>',
    );
    expect(words).toEqual(["Kept"]);
  });

  it("reads sample data inside a sentence as its placeholder", () => {
    expect(visibleWords('<h2>Delete “<var data-name="folder">Reading</var>”?</h2>')).toEqual([
      "Delete “{folder}”?",
    ]);
  });
});

describe("tableWords", () => {
  it("reads only the table under \"## Every word\"", () => {
    const markdown = [
      "| Frame | What |", "| --- | --- |", "| A | B |", "",
      "## Every word", "", "| Words | Where |", "| --- | --- |", "| `Undo` | Unpin bar |", "",
      "## Later", "| X | Y |",
    ].join("\n");
    expect(tableWords(markdown)).toEqual([{ word: "Undo", where: "Unpin bar" }]);
  });
});

describe("docs/design/sidebar.md", () => {
  it("exists", () => {
    expect(existsSync(markdownPath)).toBe(true);
  });

  it("lists every word the mock-up shows", () => {
    const listed = table().map((row) => row.word);
    expect(visibleWords(html()).filter((word) => !listed.includes(word))).toEqual([]);
  });

  it("lists no word the mock-up does not show", () => {
    const shown = visibleWords(html());
    expect(table().map((row) => row.word).filter((word) => !shown.includes(word))).toEqual([]);
  });

  it("says where each word appears", () => {
    expect(table().filter((row) => row.where === "")).toEqual([]);
  });
});
