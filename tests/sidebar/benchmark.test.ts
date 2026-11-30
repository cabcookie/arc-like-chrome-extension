// @vitest-environment happy-dom
import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";
import type { PinnedEntry, PinnedFolder } from "../../src/core/pinned/tree";
import type { SidebarState } from "../../src/core/sidebar/state";
import { click, render } from "./fake-channel";
import { spaceInUse } from "./states";

// Principle 5 in the panel (ARC-33): with 500 pinned entries, the panel
// shows a new state, and sends an action on a click, within 100 ms. The
// core's share is in tests/core/sidebar-benchmark.test.ts.
const BUDGET_MS = 100;

/** A kept favicon near the size cap (ARC-68), different for each entry. */
const icon = (i: number) => `data:image/png;base64,${String(i).padStart(8, "0")}${"A".repeat(8000)}`;

function fiveHundredEntries(openEntry = -1, { favicons = false } = {}): SidebarState {
  const entry = (i: number): PinnedEntry => ({
    kind: "entry",
    id: `entry-${i}`,
    title: `Entry ${i}`,
    url: `https://example.com/${i}`,
    open: i === openEntry,
    ...(i === openEntry && { tabId: 1000 + i }),
    drifted: false,
    ...(favicons && { favIconUrl: icon(i) }),
  });
  const folders: PinnedFolder[] = Array.from({ length: 10 }, (_, f) => ({
    kind: "folder",
    id: `folder-${f}`,
    title: `Folder ${f}`,
    children: Array.from({ length: 25 }, (_, i) => entry(f * 25 + i)),
  }));
  const loose = Array.from({ length: 250 }, (_, i) => entry(250 + i));
  return {
    ...spaceInUse(),
    pinned: { kind: "folder", id: "root", title: "Work", children: [...folders, ...loose] },
    collapsed: [],
  };
}

describe("the sidebar panel, with 500 pinned entries", () => {
  it(`shows a new state from the core in under ${BUDGET_MS} ms`, async () => {
    const { channel, $$ } = await render(fiveHundredEntries());

    const start = performance.now();
    channel.push(fiveHundredEntries(499));
    const ms = performance.now() - start;

    expect($$(".entry")).toHaveLength(500);
    expect($$(".entry.open")).toHaveLength(1);
    expect(ms).toBeLessThan(BUDGET_MS);
  });

  it(`shows a new state in under ${BUDGET_MS} ms while every entry shows its kept favicon (ARC-68)`, async () => {
    const { channel, $$ } = await render(fiveHundredEntries(-1, { favicons: true }));
    expect($$(".entry.closed img.favicon")).toHaveLength(500);

    const start = performance.now();
    channel.push(fiveHundredEntries(499, { favicons: true }));
    const ms = performance.now() - start;

    expect($$(".entry.closed img.favicon")).toHaveLength(499);
    expect($$(".entry.open img.favicon")).toHaveLength(1);
    expect(ms).toBeLessThan(BUDGET_MS);
  });

  it(`sends an action on a click in under ${BUDGET_MS} ms`, async () => {
    const { channel, $ } = await render(fiveHundredEntries());

    const start = performance.now();
    click($("[data-id='entry-499'] > .row"));
    const ms = performance.now() - start;

    expect(channel.sent).toEqual([{ type: "openEntry", entryId: "entry-499" }]);
    expect(ms).toBeLessThan(BUDGET_MS);
  });
});

describe("dragging in the sidebar panel, with 500 pinned entries (ARC-45)", () => {
  it(`sends the move on a drop in under ${BUDGET_MS} ms`, async () => {
    const { channel, $ } = await render(fiveHundredEntries());
    const fire = (selector: string, type: string, clientY = 0) => {
      const element = $(`${selector} > .row`)!;
      element.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, bottom: 30, right: 288, width: 288, height: 30, toJSON: () => ({}) });
      element.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientY }));
    };

    const start = performance.now();
    fire("[data-id='entry-499']", "dragstart");
    fire("[data-id='folder-0']", "dragover", 15);
    fire("[data-id='folder-0']", "drop", 15);
    const ms = performance.now() - start;

    expect(channel.sent).toEqual([{ type: "movePinned", id: "entry-499", parentId: "folder-0", index: 25 }]);
    expect(ms).toBeLessThan(BUDGET_MS);
  });
});

describe("folder actions in the sidebar panel, with 500 pinned entries (ARC-48)", () => {
  it(`asks before deleting a folder, and sends the delete, each in under ${BUDGET_MS} ms`, async () => {
    const { channel, $, $$ } = await render(fiveHundredEntries());

    let start = performance.now();
    $("[data-id='folder-0'] > .row")!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    flushSync();
    click($$("[role=menuitem]").find((item) => item.textContent === "Delete folder"));
    expect(performance.now() - start).toBeLessThan(BUDGET_MS);
    expect($(".dialog p")?.textContent).toBe("The folder holds 25 pinned tabs. They are deleted with it.");

    start = performance.now();
    click($$(".dialog button").find((button) => button.textContent === "Delete folder"));
    expect(performance.now() - start).toBeLessThan(BUDGET_MS);
    expect(channel.sent).toEqual([{ type: "deleteFolder", id: "folder-0", confirmed: true }]);
  });
});

describe("editing a pinned tab in the sidebar panel, with 500 pinned entries (ARC-72)", () => {
  it(`names a pinned tab in place, and sends the new name, each in under ${BUDGET_MS} ms`, async () => {
    const { channel, $ } = await render(fiveHundredEntries());

    let start = performance.now();
    $("[data-id='entry-499'] > .row")!.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true }));
    flushSync();
    expect(performance.now() - start).toBeLessThan(BUDGET_MS);
    const field = $<HTMLInputElement>("input.inline-field")!;
    expect(field.value).toBe("Entry 499");

    start = performance.now();
    field.value = "Renamed";
    field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    flushSync();
    expect(performance.now() - start).toBeLessThan(BUDGET_MS);
    expect(channel.sent).toEqual([{ type: "editEntry", id: "entry-499", title: "Renamed" }]);
  });

  it(`opens the Edit pinned tab card from the menu, and sends the change, each in under ${BUDGET_MS} ms`, async () => {
    const { channel, $, $$ } = await render(fiveHundredEntries());

    let start = performance.now();
    $("[data-id='entry-499'] > .row")!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    flushSync();
    click($$("[role=menuitem]").find((item) => item.textContent === "Edit pinned tab…"));
    expect(performance.now() - start).toBeLessThan(BUDGET_MS);

    start = performance.now();
    const address = $<HTMLInputElement>(".dialog input[aria-label='Address']")!;
    address.value = "example.com/new";
    address.dispatchEvent(new Event("input", { bubbles: true }));
    flushSync();
    click($$(".dialog button").find((button) => button.textContent === "Save"));
    expect(performance.now() - start).toBeLessThan(BUDGET_MS);
    expect(channel.sent).toEqual([
      { type: "editEntry", id: "entry-499", title: "Entry 499", url: "https://example.com/new" },
    ]);
  });
});
