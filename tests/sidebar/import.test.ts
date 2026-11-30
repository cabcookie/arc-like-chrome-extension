// @vitest-environment happy-dom
import { flushSync } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ImportFolder } from "../../src/core/pinned/import";
import type { SidebarRequest } from "../../src/core/sidebar/channel";
import { click, render, settle } from "./fake-channel";
import { press } from "./mount";
import { spaceInUse } from "./states";

// ARC-59, frames 14 to 16 of the mock-up (ARC-55): "Import bookmark folder…"
// in the Space menu opens a card that lists the bookmark folders outside
// "Spaces"; Import sends the chosen folder to the core, and the undo bar
// offers to undo the import for 5 seconds. The Spaces of spaceInUse() are
// Work, Private and Club.

afterEach(() => vi.useRealTimers());

const FOLDERS: ImportFolder[] = [
  { id: "toolbar", title: "Bookmarks Toolbar", count: 14, children: [] },
  { id: "menu", title: "Bookmarks Menu", count: 1, children: [] },
  {
    id: "other",
    title: "Other Bookmarks",
    count: 71,
    children: [
      { id: "old", title: "Old work links", count: 23, children: [{ id: "travel", title: "Travel", count: 0, children: [] }] },
      { id: "recipes", title: "Recipes", count: 41, children: [] },
    ],
  },
];

const NOW = 1_000_000;

async function sidebar({ count = 23 } = {}) {
  const rendered = await render(spaceInUse());
  rendered.channel.answer = (request: SidebarRequest) => {
    if (request.type === "importableFolders") return structuredClone(FOLDERS);
    if (request.type === "importFolder") return { importId: "import-1", count, undoUntil: Date.now() + 5_000 };
    return undefined;
  };
  const dot = (name: string) => rendered.$(`nav .space[title='${name}']`);
  const items = () => rendered.$$("[role=menu] [role=menuitem]");
  const item = (label: string) => items().find((i) => i.textContent === label);
  const dialog = () => rendered.$(".dialog");
  const button = (label: string) => rendered.$$<HTMLButtonElement>(".dialog .buttons button").find((b) => b.textContent === label);
  const rows = () => rendered.$$(".dialog [role=treeitem] > .row");
  const row = (title: string) => rows().find((r) => r.querySelector(".title")?.textContent === title);
  const listed = () => rows().map((r) => `${r.querySelector(".title")?.textContent} · ${r.querySelector(".hint")?.textContent}`);
  const menuFor = (name: string) => {
    dot(name)?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 100, clientY: 600 }));
    flushSync();
  };
  /** Opens the import card from the Space menu of the Space `name`. */
  const openCard = async (name = "Private") => {
    menuFor(name);
    click(item("Import bookmark folder…"));
    await settle();
  };
  return { ...rendered, items, item, dialog, button, rows, row, listed, menuFor, openCard };
}

describe("Import bookmark folder… in the Space menu (frame 14)", () => {
  it("is the second item, after Edit Space… and before the line", async () => {
    const { $$, menuFor } = await sidebar();

    menuFor("Private");

    expect($$("[role=menu] > *").map((e) => (e.tagName === "HR" ? "line" : e.textContent))).toEqual([
      "Edit Space…",
      "Import bookmark folder…",
      "line",
      "Move left",
      "Move right",
      "line",
      "Delete Space…",
    ]);
  });

  it("asks the core for the folders and opens the card Import a bookmark folder for that Space", async () => {
    const { channel, dialog, items, openCard } = await sidebar();

    await openCard("Private");

    expect(channel.sent).toEqual([{ type: "importableFolders" }]);
    expect(items()).toEqual([]);
    expect(dialog()?.querySelector("h2")?.textContent).toBe("Import a bookmark folder");
    expect(dialog()?.querySelector("p")?.textContent).toBe(
      "Its bookmarks are copied into “Private”. The folder stays where it is.",
    );
  });
});

describe("the import card (frame 15)", () => {
  it("lists the folders with their bookmark counts, the singular for one", async () => {
    const { listed, openCard } = await sidebar();

    await openCard();

    expect(listed()).toEqual(["Bookmarks Toolbar · 14 bookmarks", "Bookmarks Menu · 1 bookmark", "Other Bookmarks · 71 bookmarks"]);
  });

  it("expands and collapses a folder with folders inside it, as the pinned tabs do", async () => {
    const { listed, row, openCard } = await sidebar();
    await openCard();
    const other = row("Other Bookmarks")!;
    expect(other.parentElement?.getAttribute("aria-expanded")).toBe("false");
    expect(row("Bookmarks Toolbar")?.parentElement?.hasAttribute("aria-expanded")).toBe(false);

    click(other.querySelector(".chevron"));
    expect(listed()).toEqual([
      "Bookmarks Toolbar · 14 bookmarks",
      "Bookmarks Menu · 1 bookmark",
      "Other Bookmarks · 71 bookmarks",
      "Old work links · 23 bookmarks",
      "Recipes · 41 bookmarks",
    ]);
    expect(other.parentElement?.getAttribute("aria-expanded")).toBe("true");

    click(row("Old work links")?.querySelector(".chevron"));
    expect(listed()).toContain("Travel · 0 bookmarks");

    click(other.querySelector(".chevron"));
    expect(listed()).toHaveLength(3);
  });

  it("opens and closes a folder with → and ← on its row", async () => {
    const { listed, row, openCard } = await sidebar();
    await openCard();

    press(row("Other Bookmarks"), "ArrowRight");
    expect(listed()).toHaveLength(5);

    press(row("Other Bookmarks"), "ArrowLeft");
    expect(listed()).toHaveLength(3);
  });

  it("greys Import until a folder is chosen, and highlights the chosen folder", async () => {
    const { button, row, openCard } = await sidebar();
    await openCard();
    expect(button("Import")?.disabled).toBe(true);

    click(row("Bookmarks Menu"));

    expect(button("Import")?.disabled).toBe(false);
    expect(row("Bookmarks Menu")?.classList.contains("active")).toBe(true);
    expect(row("Bookmarks Menu")?.parentElement?.getAttribute("aria-selected")).toBe("true");
    expect(row("Bookmarks Toolbar")?.parentElement?.getAttribute("aria-selected")).toBe("false");
  });

  it("sends the chosen folder and the Space on Import, and closes", async () => {
    const { channel, button, dialog, row, openCard } = await sidebar();
    await openCard("Club");
    click(row("Other Bookmarks")?.querySelector(".chevron"));

    click(row("Old work links"));
    click(button("Import"));
    await settle();

    expect(channel.sent.at(-1)).toEqual({ type: "importFolder", spaceId: "club", folderId: "old" });
    expect(dialog()).toBeNull();
  });

  it("imports on Enter once a folder is chosen, and does nothing on Enter before", async () => {
    const { channel, dialog, row, openCard } = await sidebar();
    await openCard();

    press(dialog(), "Enter");
    expect(channel.sent).toEqual([{ type: "importableFolders" }]);
    expect(dialog()).not.toBeNull();

    click(row("Bookmarks Toolbar"));
    press(row("Bookmarks Toolbar"), "Enter");
    await settle();

    expect(channel.sent.at(-1)).toEqual({ type: "importFolder", spaceId: "private", folderId: "toolbar" });
    expect(dialog()).toBeNull();
  });

  it("closes on Cancel and on Esc, and imports nothing", async () => {
    const { channel, button, dialog, row, openCard } = await sidebar();
    await openCard();
    click(row("Bookmarks Toolbar"));

    click(button("Cancel"));
    expect(dialog()).toBeNull();

    await openCard();
    press(dialog(), "Escape");
    expect(dialog()).toBeNull();
    expect(channel.sent.map((r) => r.type)).toEqual(["importableFolders", "importableFolders"]);
  });
});

describe("the import undo bar (frame 16)", () => {
  async function imported(count = 23) {
    const rendered = await sidebar({ count });
    await rendered.openCard();
    click(rendered.row("Bookmarks Toolbar"));
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"], now: NOW });
    click(rendered.button("Import"));
    await vi.advanceTimersByTimeAsync(0);
    flushSync();
    return { ...rendered, bar: () => rendered.$(".toast") };
  }

  it("says how many bookmarks were imported, with Undo", async () => {
    const { bar } = await imported(23);

    expect(bar()?.querySelector("span")?.textContent).toBe("23 bookmarks imported");
    expect(bar()?.querySelector("button")?.textContent).toBe("Undo");
  });

  it("says 1 bookmark imported in the singular", async () => {
    const { bar } = await imported(1);

    expect(bar()?.querySelector("span")?.textContent).toBe("1 bookmark imported");
  });

  it("sends undoImport on Undo, and goes", async () => {
    const { bar, channel } = await imported();

    click(bar()?.querySelector("button"));

    expect(channel.sent.at(-1)).toEqual({ type: "undoImport", importId: "import-1" });
    expect(bar()).toBeNull();
  });

  it("goes after 5 seconds", async () => {
    const { bar } = await imported();

    vi.advanceTimersByTime(4_999);
    flushSync();
    expect(bar()).not.toBeNull();
    vi.advanceTimersByTime(1);
    flushSync();
    expect(bar()).toBeNull();
  });
});
