import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { tableWords, visibleWords } from "./sidebar-text";

// ARC-67: renaming a pinned tab in place, editing its name and address, a
// temporary tab dragged up to pin it, and the same page pinned in two Spaces,
// drawn as frames 19 and on for the owner to decide.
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

/** The rows of the "## The frames" table of sidebar.md, as [number, frame]. */
const frameRows = (): [number, string][] =>
  [
    ...(markdown().split(/^## The frames$/m)[1] ?? "")
      .split(/^## /m)[0]!
      .matchAll(/^\| (\d+) \| ([^|]+) \|/gm),
  ].map((match) => [Number(match[1]), match[2]!.trim()]);

describe("docs/design/sidebar.html, part 4", () => {
  it("numbers the new frames 19 to 26, in the frames table", () => {
    expect(frameRows().map(([n]) => n)).toEqual(
      Array.from({ length: 26 }, (_, i) => i + 1),
    );
  });

  it("renames a pinned tab in place, with its name selected in the row's field", () => {
    const html = frame(read(), "entry-rename");
    expect(html).toMatch(/<li class="entry[^"]*"/);
    expect(html).toMatch(
      /class="inline-field" role="textbox" aria-label="Pinned tab name"/,
    );
    expect(html).toMatch(/class="selected-text"/);
  });

  it("offers Rename, with F2, and Edit pinned tab… in a pinned tab's menu", () => {
    expect(visibleWords(frame(read(), "entry-menu"))).toEqual([
      "Rename",
      "F2",
      "Edit pinned tab…",
    ]);
  });

  it("edits the name and the address in one card", () => {
    expect(visibleWords(frame(read(), "entry-edit"))).toEqual([
      "Edit pinned tab",
      "Name",
      "Address",
      "Cancel",
      "Save",
    ]);
  });

  it("says why an address is invalid, and greys out Save", () => {
    const html = frame(read(), "entry-edit-invalid");
    expect(html).toMatch(/class="field invalid"[^>]*aria-invalid="true"/);
    expect(visibleWords(html)).toContain(
      "Enter a web address, starting with https:// or http://",
    );
    expect(html).toMatch(
      /<button class="button primary" aria-disabled="true">Save</,
    );
    expect(read()).toMatch(/\.field\.invalid\s*\{[^}]*var\(--danger\)/);
  });

  it("drags a temporary tab into the pinned tabs, with ARC-45's accent line where it lands", () => {
    const html = frame(read(), "pin-drag-line");
    expect(html).toMatch(/class="row[^"]*\bdrop-before\b/);
    expect(html).toMatch(
      /aria-label="Temporary tabs"[\s\S]*class="row[^"]*\bdragging\b/,
    );
    expect(read()).toMatch(
      /\.row\.drop-before::before\s*\{[^}]*height:\s*2px[^}]*background:\s*var\(--accent\)/,
    );
  });

  it("drags a temporary tab onto a folder, which takes the drop", () => {
    const html = frame(read(), "pin-drag-folder");
    expect(html).toMatch(
      /<li class="folder"[^>]*>\s*<div class="row[^"]*\bdrop-into\b/,
    );
    expect(read()).toMatch(
      /\.row\.drop-into\s*\{[^}]*background:\s*var\(--selected\)/,
    );
  });

  it("offers Pin tab in a temporary tab's menu, the drag's keyboard way", () => {
    expect(visibleWords(frame(read(), "temporary-menu"))).toEqual(["Pin tab"]);
  });

  it("shows the same page pinned in two Spaces", () => {
    const html = frame(read(), "pinned-twice");
    expect(html.match(/class="sidebar"/g)).toHaveLength(2);
  });

  it("lists every new word with where it shows", () => {
    const rows = tableWords(markdown());
    for (const word of [
      "Rename",
      "F2",
      "Edit pinned tab…",
      "Edit pinned tab",
      "Pinned tab name",
      "Enter a web address, starting with https:// or http://",
      "Pin tab",
    ]) {
      expect(rows.find((row) => row.word === word)?.where ?? "").not.toBe("");
    }
  });
});

describe("docs/design/sidebar.md, choices 20 and on", () => {
  // The owner decided these choices in ARC-70, so each records the decision
  // where the proposal first gave its recommendation.
  it.each([20, 21, 22, 24, 25, 26, 27])(
    "lists choice %i with its alternative and the owner's decision",
    (n) => {
      expect(choice(n)).toMatch(/alternative/i);
      expect(choice(n)).toMatch(/Decided by Carsten, 2026-11-30 \(ARC-70\)/);
    },
  );

  it("keeps one click opening the tab when a double-click renames it", () => {
    expect(choice(20)).toMatch(/double-click/i);
    expect(choice(20)).toMatch(/one click/i);
    expect(choice(20)).toMatch(/F2/);
    expect(choice(20)).toMatch(/Enter/);
    expect(choice(20)).toMatch(/Esc/);
  });

  it("records the owner's decision on what a new address does to an open bound tab", () => {
    expect(choice(23)).toMatch(/drift/i);
    expect(choice(23)).toMatch(/loads? the new address/i);
    expect(choice(23)).toMatch(/no reload|nothing reloads/i);
    expect(choice(23)).toContain("Decided by Carsten, 2026-11-30");
  });

  it("says what dragging a temporary tab up does to the tab", () => {
    expect(choice(24)).toMatch(/without reloading/i);
    expect(choice(24)).toMatch(/drop-into|folder/i);
  });

  it("gives every drag a menu item for the keyboard", () => {
    expect(choice(25)).toMatch(/Pin tab/);
    expect(choice(25)).toMatch(/Shift\+F10/);
  });

  it("says exactly where pinning one page in a second Space breaks today", () => {
    const text = choice(26);
    expect(text).toMatch(/bookmarkPage/);
    expect(text).toMatch(/browser-places\.js/);
    expect(text).toMatch(/onCreated/);
    expect(text).toMatch(/140/);
    expect(text).toMatch(/161/);
    expect(text).toMatch(/pin-two-spaces\.firefox\.test\.ts/);
  });

  it("covers Firefox's Remove, which deletes the page's bookmark in every Space", () => {
    expect(choice(27)).toMatch(/every Space/);
    expect(choice(27)).toMatch(/principle 1/i);
  });

  it("asks for no new permission", () => {
    expect(choice(22) + choice(26)).toMatch(/no new permission/i);
  });
});
