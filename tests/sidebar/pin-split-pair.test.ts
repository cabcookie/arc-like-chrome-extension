// @vitest-environment happy-dom
import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";
import type { SidebarState } from "../../src/core/sidebar/state";
import { click, render } from "./fake-channel";
import { press } from "./mount";
import { spaceInUse } from "./states";

// ARC-96, frame 36 and choice 42 of the mock-up approved in ARC-88: Pin split
// pair, in the menu of a tab that a window of a split pair shows. It follows
// Pin tab in a temporary tab's menu, and Edit pinned tab… in a pinned tab's.

/** Frame 1, with the windows 1 (the pinned tab "Add-ons · MDN") and 2 (the temporary tab 22) a split pair. */
const paired = (): SidebarState => ({ ...spaceInUse(), pairWindows: [1, 2] });

function rightClick(element: Element): void {
  element.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 30, clientY: 50 }));
  flushSync();
}

async function sidebar(state: SidebarState) {
  const rendered = await render(state);
  const labels = () => rendered.$$("[role=menu] [role=menuitem]").map((i) => i.firstChild?.textContent);
  const menuItem = (label: string) => rendered.$$("[role=menu] [role=menuitem]").find((i) => i.firstChild?.textContent === label);
  const tab = (id: number) => rendered.$(`[data-tab='${id}'] > .row`)!;
  const entry = (id: string) => rendered.$(`[role='treeitem'][data-id='${id}'] > .row`)!;
  return { ...rendered, labels, menuItem, tab, entry };
}

describe("Pin split pair", () => {
  it("follows Pin tab in the menu of a temporary tab that a window of a pair shows", async () => {
    const { tab, labels } = await sidebar(paired());

    rightClick(tab(22));

    expect(labels()).toEqual(["Pin tab", "Pin split pair"]);
  });

  it("follows Edit pinned tab… in the menu of a pinned tab that a window of a pair shows", async () => {
    const { entry, labels } = await sidebar(paired());

    rightClick(entry("mdn"));

    expect(labels()).toEqual(["Rename", "Edit pinned tab…", "Pin split pair"]);
  });

  it("is not offered on a tab no window of a pair shows", async () => {
    const { tab, entry, labels } = await sidebar(paired());

    rightClick(tab(21));
    expect(labels()).toEqual(["Pin tab"]);
    press(document.querySelector("[role=menu]"), "Escape");
    rightClick(entry("mail"));
    expect(labels()).toEqual(["Rename", "Edit pinned tab…"]);
  });

  it("is not offered while no window is a pair, as with the flag off", async () => {
    const { tab, labels } = await sidebar(spaceInUse());

    rightClick(tab(22));

    expect(labels()).toEqual(["Pin tab"]);
  });

  it("pins the pair of the tab's window", async () => {
    const { tab, menuItem, channel } = await sidebar(paired());
    rightClick(tab(22));

    click(menuItem("Pin split pair"));

    expect(channel.sent).toEqual([{ type: "pinSplitPair", tabId: 22 }]);
  });

  it("pins the pair of a pinned tab's window", async () => {
    const { entry, menuItem, channel } = await sidebar(paired());
    rightClick(entry("mdn"));

    click(menuItem("Pin split pair"));

    expect(channel.sent).toEqual([{ type: "pinSplitPair", tabId: 12 }]);
  });
});
