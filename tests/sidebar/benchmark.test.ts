// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import type { PinnedEntry, PinnedFolder } from "../../src/core/pinned/tree";
import type { SidebarState } from "../../src/core/sidebar/state";
import { click, render } from "./fake-channel";
import { spaceInUse } from "./states";

// Principle 5 in the panel (ARC-33): with 500 pinned entries, the panel
// shows a new state, and sends an action on a click, within 100 ms. The
// core's share is in tests/core/sidebar-benchmark.test.ts.
const BUDGET_MS = 100;

function fiveHundredEntries(openEntry = -1): SidebarState {
  const entry = (i: number): PinnedEntry => ({
    kind: "entry",
    id: `entry-${i}`,
    title: `Entry ${i}`,
    url: `https://example.com/${i}`,
    open: i === openEntry,
    ...(i === openEntry && { tabId: 1000 + i }),
    drifted: false,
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

  it(`sends an action on a click in under ${BUDGET_MS} ms`, async () => {
    const { channel, $ } = await render(fiveHundredEntries());

    const start = performance.now();
    click($("[data-id='entry-499'] > .row"));
    const ms = performance.now() - start;

    expect(channel.sent).toEqual([{ type: "openEntry", entryId: "entry-499" }]);
    expect(ms).toBeLessThan(BUDGET_MS);
  });
});
