import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { tableWords, visibleWords } from "./sidebar-text";

// ARC-53: reordering Spaces, importing a bookmark folder into a Space, the
// adoption setting on the options page, and moving pinned tabs by keyboard,
// drawn as frames 13 and on for the owner to decide.
const read = () => readFileSync("docs/design/sidebar.html", "utf8");
const markdown = () => readFileSync("docs/design/sidebar.md", "utf8");

/** The numbered item `n` under "## Choices this proposal makes" in sidebar.md. */
const choice = (n: number): string =>
  (markdown().split(/^## Choices this proposal makes$/m)[1] ?? "")
    .split(/^(?=\d+\. )/m)
    .find((item) => item.startsWith(`${n}. `)) ?? "";

/** The HTML of the element that carries `data-state="<state>"`, up to its closing tag. */
const frame = (html: string, state: string): string => {
  const start = html.search(new RegExp(`<([a-z]+)[^>]*data-state="${state}"`));
  if (start < 0) return "";
  const name = html.slice(start + 1).match(/^[a-z]+/)?.[0] ?? "";
  const tags = new RegExp(`<${name}\\b|</${name}>`, "g");
  tags.lastIndex = start;
  let depth = 0;
  for (let match = tags.exec(html); match; match = tags.exec(html)) {
    depth += match[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return html.slice(start, match.index + match[0].length);
  }
  return html.slice(start);
};

/** The frame numbers in the "## The frames" table of sidebar.md. */
const frameNumbers = (): number[] =>
  [...(markdown().split(/^## The frames$/m)[1] ?? "").split(/^## /m)[0]!.matchAll(/^\| (\d+) \|/gm)].map(
    (match) => Number(match[1]),
  );

describe("docs/design/sidebar.html, part 3", () => {
  it("numbers the new frames after frame 12, in the frames table", () => {
    expect(frameNumbers().slice(0, 18)).toEqual(Array.from({ length: 18 }, (_, i) => i + 1));
  });

  it("drags a Space's dot to reorder the Spaces, with the 2 px accent line between two dots", () => {
    const html = frame(read(), "space-reorder");
    expect(html).toMatch(/class="space[^"]*\bdragging\b/);
    expect(html).toMatch(/class="drop-line-vertical"/);
    expect(read()).toMatch(/\.drop-line-vertical\s*\{[^}]*width:\s*2px[^}]*background:\s*var\(--accent\)/);
  });

  it("offers Move left, Move right and the import in the Space menu", () => {
    const words = visibleWords(frame(read(), "space-menu-part3"));
    expect(words).toEqual(["Edit Space…", "Import bookmark folder…", "Move left", "Move right", "Delete Space…"]);
  });

  it("greys out Move left on the first Space", () => {
    expect(frame(read(), "space-menu-part3")).toMatch(/<button role="menuitem" aria-disabled="true"[^>]*>Move left</);
  });

  it("imports a folder through a card that says the folder stays where it is", () => {
    const words = visibleWords(frame(read(), "import-folder"));
    expect(words).toEqual(
      expect.arrayContaining([
        "Import a bookmark folder",
        "Its bookmarks are copied into “{space}”. The folder stays where it is.",
        "{count} bookmarks",
        "Cancel",
        "Import",
      ]),
    );
  });

  it("never offers the Spaces folder for import", () => {
    expect(frame(read(), "import-folder")).not.toMatch(/>Spaces</);
  });

  it("follows an import with the undo bar", () => {
    const words = visibleWords(frame(read(), "import-done"));
    expect(words).toEqual(expect.arrayContaining(["{count} bookmarks imported", "Undo"]));
  });

  it("moves a focused pinned tab by keyboard and says where it went", () => {
    const html = frame(read(), "keyboard-move");
    expect(html).toMatch(/class="row[^"]*\bfocused\b/);
    expect(html).toMatch(/role="status"[^>]*>Moved into “<var data-name="folder">/);
  });

  it("draws the options page at about:addons' card width, with the adoption setting on", () => {
    const html = frame(read(), "options");
    expect(html).not.toBe("");
    expect(read()).toMatch(/--options-width:\s*664px/);
    expect(html).toMatch(/role="checkbox"[^>]*aria-checked="true"/);
    expect(visibleWords(html)).toEqual(
      expect.arrayContaining(["Move tabs from outside a Space into the active Space", "Open the setup guide"]),
    );
  });

  it("keeps the options page's existing link to the setup guide as the page has it", () => {
    const page = readFileSync("src/entrypoints/options/index.html", "utf8");
    expect(page).toContain(">Open the setup guide</a>");
  });

  it("lists every new word with where it shows", () => {
    const rows = tableWords(markdown());
    for (const word of ["Move left", "Move right", "Import bookmark folder…", "{count} bookmarks imported"]) {
      expect(rows.find((row) => row.word === word)?.where ?? "").not.toBe("");
    }
  });
});

describe("docs/design/sidebar.md, choices 13 and on", () => {
  it.each([13, 14, 15, 16, 17, 18, 19])("lists choice %i with its alternative", (n) => {
    expect(choice(n)).toMatch(/alternative/i);
  });

  it("compares dragging the dots with items in the Space menu for reordering", () => {
    const text = choice(13) + choice(14);
    expect(text).toMatch(/drag/i);
    expect(text).toMatch(/Space menu/);
    expect(text).toMatch(/2 px/);
  });

  it("says that importing never moves, changes or deletes the folder outside Spaces", () => {
    expect(choice(15)).toMatch(/outside “Spaces”/);
    expect(choice(15)).toMatch(/copied/);
    expect(choice(15)).toMatch(/principle 1/i);
  });

  it("checks the keys against Firefox's and the extension's shortcuts on every platform", () => {
    const text = choice(19);
    for (const platform of ["macOS", "Windows", "Linux"]) expect(text).toContain(platform);
    expect(text).toMatch(/Back/);
    expect(text).toMatch(/Alt\+Shift\+C/);
    expect(text).toMatch(/Mission Control/);
  });
});
