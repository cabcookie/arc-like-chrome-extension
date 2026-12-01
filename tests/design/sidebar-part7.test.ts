import { describe, expect, it } from "vitest";

import { choice, frame, frameRows, readMockup, readProposal } from "./sidebar-doc";
import { tableWords, visibleWords } from "./sidebar-text";

// ARC-111: the beta channel link, and moving settings between channels with an
// export and an import (requirement 13), drawn as frames 41 and on, with
// choices 51 and on, for the owner to decide.
const read = readMockup;

const section = (heading: string): string =>
  (readProposal().split(new RegExp(`^## ${heading}$`, "m"))[1] ?? "").split(/^## /m)[0]!;

describe("docs/design/sidebar.html, part 7", () => {
  it("numbers the new frames 41 to 48, in the frames table", () => {
    expect(frameRows().map(([n]) => n)).toEqual(Array.from({ length: 48 }, (_, i) => i + 1));
  });

  it("gives the options page a section with the beta link, Export settings… and Import settings…", () => {
    const words = visibleWords(frame(read(), "options-switch-stable"));
    expect(words).toContain("Switch versions");
    expect(words).toContain("Try new features earlier in the beta");
    expect(words).toContain("Export settings…");
    expect(words).toContain("Import settings…");
  });

  it("links the beta and the alpha to the other versions instead of to the beta", () => {
    const words = visibleWords(frame(read(), "options-switch-beta"));
    expect(words).toContain("Switch to another version");
    expect(words).not.toContain("Try new features earlier in the beta");
  });

  it("says where the export saved the file", () => {
    expect(visibleWords(frame(read(), "options-exported"))).toContain("Saved as “{file}”.");
  });

  it("says what the import brought in", () => {
    expect(visibleWords(frame(read(), "options-imported"))).toContain("Imported your settings and {count} Spaces.");
  });

  it("says when settings from a newer version were left out", () => {
    const words = visibleWords(frame(read(), "options-imported-partly"));
    expect(words).toContain("Imported your settings and {count} Spaces.");
    expect(words.some((word) => /newer version/.test(word) && /left out/.test(word))).toBe(true);
  });

  it("refuses a damaged file and a file of a newer format, and changes nothing", () => {
    for (const state of ["options-import-damaged", "options-import-newer"]) {
      expect(visibleWords(frame(read(), state)).some((word) => /Nothing was changed\./.test(word))).toBe(true);
    }
    expect(visibleWords(frame(read(), "options-import-damaged")).join(" ")).toMatch(/damaged/);
    expect(visibleWords(frame(read(), "options-import-newer")).join(" ")).toMatch(/newer version/);
  });

  it("draws the website page that explains the switch: export, remove, install, import", () => {
    const html = frame(read(), "site-switch");
    const text = visibleWords(html).join(" ");
    expect(html.match(/<li\b/g)?.length ?? 0).toBeGreaterThanOrEqual(5);
    for (const step of ["Export settings…", "Remove", "Import settings…", "Preferences"]) expect(text).toContain(step);
    expect(text).toMatch(/bookmarks/);
    expect(text).toMatch(/Back to the stable version/);
  });

  it("lists every new word with where it shows", () => {
    const rows = tableWords(readProposal());
    for (const word of [
      "Switch versions",
      "Switch to another version",
      "Export settings…",
      "Import settings…",
      "Saved as “{file}”.",
      "Imported your settings and {count} Spaces.",
    ]) {
      expect(rows.find((row) => row.word === word)?.where ?? "").not.toBe("");
    }
  });
});

describe("docs/design/sidebar.md, part 7", () => {
  it("states that frames 27 to 40 are approved, not waiting", () => {
    const intro = readProposal().split(/^## /m)[0]!;
    expect(intro).not.toMatch(/27 to 33, which wait/);
    expect(intro).not.toMatch(/34 to 40, which wait/);
    expect(intro).toMatch(/ARC-82/);
    expect(intro).toMatch(/ARC-88/);
    expect(intro).toMatch(/ARC-111/);
  });

  it.each(Array.from({ length: 8 }, (_, i) => 51 + i))(
    "lists choice %i with its alternative and a recommendation",
    (n) => {
      expect(choice(n)).toMatch(/alternative/i);
      expect(choice(n)).toMatch(/recommend/i);
    },
  );

  it("says what the file holds: the settings, the Spaces' layout, and not the visited pages", () => {
    const text = choice(53);
    expect(text).toMatch(/storage\.local/);
    expect(text).toMatch(/Spaces' layout|layout of the Spaces/);
    expect(text).toMatch(/visited pages/);
  });

  it("says what happens to a file from a newer or an older version, and to a damaged one", () => {
    const text = choice(55);
    expect(text).toMatch(/newer/);
    expect(text).toMatch(/older/);
    expect(text).toMatch(/damaged/);
  });

  it("states that part 7 needs no new permission, and names `downloads` as the one it avoids", () => {
    const text = section("Permissions for part 7");
    expect(text).toMatch(/no new permission/i);
    expect(text).toContain("`downloads`");
    expect(text).toMatch(/file input|<input type="file">/);
  });
});
