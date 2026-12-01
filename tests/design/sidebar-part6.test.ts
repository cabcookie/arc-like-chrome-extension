import { describe, expect, it } from "vitest";

import { choice, frame, frameRows, readMockup, readProposal } from "./sidebar-doc";
import { tableWords, visibleWords } from "./sidebar-text";

// ARC-86: a split pair pinned as one entry that restores both windows
// (requirement 5), drawn as frames 34 and on, with choices 40 and on, for the
// owner to decide.
const read = readMockup;

describe("docs/design/sidebar.html, part 6", () => {
  it("numbers the new frames 34 to 40, in the frames table", () => {
    expect(frameRows().map(([n]) => n).slice(0, 40)).toEqual(
      Array.from({ length: 40 }, (_, i) => i + 1),
    );
  });

  it("shows a pinned split pair open and closed, each as one row with both pages' favicons", () => {
    const open = frame(read(), "pair-open");
    expect(open).toMatch(/class="pair-icon"/);
    expect(open).toMatch(/class="open-dot"/);
    expect(visibleWords(open)).toContain("Close split pair");
    const closed = frame(read(), "pair-closed");
    expect(closed).toMatch(/class="pair-icon"/);
    expect(closed).not.toMatch(/class="open-dot"/);
    expect(visibleWords(closed)).toContain("Split pair");
  });

  it("names a newly pinned pair after its two pages", () => {
    expect(visibleWords(frame(read(), "pair-new-name"))).toContain("{left} + {right}");
  });

  it("shows a pair with a page moved away, and the button that takes it back", () => {
    const html = frame(read(), "pair-drifted");
    expect(html).toMatch(/class="drift-marker"/);
    const words = visibleWords(html);
    expect(words).toContain("Moved away from the pinned page");
    expect(words).toContain("Back to the pinned pages");
  });

  it("pins a split pair from the menu of a tab in one of its windows", () => {
    expect(visibleWords(frame(read(), "pair-pin-menu"))).toEqual(["Pin tab", "Pin split pair"]);
  });

  it("gives a pinned pair a menu with Rename, Edit split pair… and Unpin split pair", () => {
    expect(visibleWords(frame(read(), "pair-menu"))).toEqual([
      "Rename",
      "F2",
      "Edit split pair…",
      "Unpin split pair",
    ]);
  });

  it("edits a pair's name and its two addresses in one card", () => {
    expect(visibleWords(frame(read(), "pair-edit"))).toEqual([
      "Edit split pair",
      "Name",
      "Left page",
      "Right page",
      "Cancel",
      "Save",
    ]);
  });

  it("offers undo after unpinning a pair", () => {
    const words = visibleWords(frame(read(), "pair-unpin-undo"));
    expect(words).toContain("Unpinned");
    expect(words).toContain("Undo");
  });

  it("shows what Firefox's bookmarks show: a folder with the marker and the two pages", () => {
    const html = frame(read(), "pair-bookmarks");
    expect(visibleWords(html)).toContain("◫ {name}");
    expect(html.match(/class="library-bookmark"/g)).toHaveLength(2);
  });

  it("lists every new word with where it shows", () => {
    const rows = tableWords(readProposal());
    for (const word of [
      "Split pair",
      "Close split pair",
      "{left} + {right}",
      "Back to the pinned pages",
      "Pin split pair",
      "Edit split pair…",
      "Unpin split pair",
      "Edit split pair",
      "Left page",
      "Right page",
      "◫ {name}",
    ]) {
      expect(rows.find((row) => row.word === word)?.where ?? "").not.toBe("");
    }
  });
});

describe("docs/design/sidebar.md, choices 40 and on", () => {
  it.each(Array.from({ length: 11 }, (_, i) => 40 + i))(
    "lists choice %i with its alternative and a recommendation",
    (n) => {
      expect(choice(n)).toMatch(/alternative/i);
      expect(choice(n)).toMatch(/recommend/i);
    },
  );

  it("says how the pair looks closed, open and with one window closed by hand", () => {
    const text = choice(40);
    expect(text).toMatch(/closed/i);
    expect(text).toMatch(/one of its windows|one window/i);
  });

  it("says what happens when one of the two pages is pinned already", () => {
    expect(choice(43)).toMatch(/pinned already/i);
  });

  it("says what a click does when one window was closed by hand", () => {
    expect(choice(44)).toMatch(/closed by hand/i);
  });

  it("states the storage plainly: where in bookmarks, what Firefox shows, and edits made there", () => {
    const text = choice(47);
    expect(text).toMatch(/Space's folder/);
    expect(text).toMatch(/◫/);
    expect(text).toMatch(/bookmark manager|Library/);
    expect(text).toMatch(/Sync/);
  });

  it("says whether a pair that is not pinned survives a restart", () => {
    const text = choice(49);
    expect(text).toMatch(/restart/i);
    expect(text).toMatch(/not pinned|unpinned/i);
  });

  it("covers the keyboard for every action", () => {
    const text = choice(50);
    for (const key of ["Enter", "F2", "Shift+F10", "⌥↑", "Esc"]) expect(text).toContain(key);
    for (const action of ["Pin split pair", "Edit split pair…", "Unpin split pair", "Undo"]) {
      expect(text).toContain(action);
    }
  });

  it("states that part 6 needs no new permission, and names the one that would help as an alternative", () => {
    const section = (readProposal().split(/^## Permissions for part 6$/m)[1] ?? "").split(/^## /m)[0]!;
    expect(section).toMatch(/no new permission/i);
    for (const name of ["`bookmarks`", "`tabs`", "`cookies`", "`sessions`"]) expect(section).toContain(name);
  });
});
