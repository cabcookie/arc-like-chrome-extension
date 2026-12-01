// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { click, render } from "./fake-channel";
import { press } from "./mount";
import { driftedPair, spaceWithPairs } from "./pair-states";

// ARC-96, frames 34 and 35 and choices 40, 41 and 44 of the mock-up approved
// in ARC-88: a pinned split pair is one row among the pinned tabs, with both
// pages' favicons side by side in one frame and the pair's name.

const item = (target: HTMLElement, id: string) => {
  const element = target.querySelector<HTMLElement>(`[role='treeitem'][data-id='${id}']`);
  if (!element) throw new Error(`No tree item ${id}`);
  return element;
};
const row = (target: HTMLElement, id: string) => item(target, id).querySelector<HTMLElement>(":scope > .row")!;
const button = (target: HTMLElement, id: string, title: string) =>
  row(target, id).querySelector<HTMLButtonElement>(`button[title='${title}']`);

describe("a pinned split pair's row", () => {
  it("is one tree item with both favicons in one frame, left then right, and the pair's name", async () => {
    const { target } = await render(spaceWithPairs());

    const pair = item(target, "pair-open");
    const frame = pair.querySelector<HTMLElement>(".pair-favicons");
    expect(frame?.getAttribute("title")).toBe("Split pair");
    expect([...frame!.querySelectorAll("img")].map((img) => img.getAttribute("src"))).toEqual([
      "data:image/png;base64,RE9DUw==",
      "data:image/png;base64,TUFJTA==",
    ]);
    expect(row(target, "pair-open").querySelector(".title")?.textContent).toBe("Docs + Mail");
    expect(pair.hasAttribute("aria-expanded")).toBe(false);
    expect(target.querySelector("[data-id='pair-docs']")).toBeNull();
    expect(target.textContent).not.toContain("◫");
  });

  it("has the states of a pinned tab: open with the dot, closed in grey with the first letters", async () => {
    const { target } = await render(spaceWithPairs());

    expect(item(target, "pair-open").classList).toContain("open");
    expect(row(target, "pair-open").querySelector(".open-dot")).not.toBeNull();
    expect(item(target, "pair-closed").classList).toContain("closed");
    expect(row(target, "pair-closed").querySelector(".open-dot")).toBeNull();
    expect([...row(target, "pair-closed").querySelectorAll(".pair-favicons .letter")].map((l) => l.textContent)).toEqual(["S", "T"]);
  });

  it("is open while one page's tab is open", async () => {
    const open = spaceWithPairs().pinned.children[1]!;
    if (open.kind !== "folder") throw new Error("No pair");
    const [left, right] = open.children;
    const oneOpen = { ...open, children: [left!, { ...right!, open: false, tabId: undefined }] } as typeof open;
    const { target } = await render(spaceWithPairs(oneOpen));

    expect(item(target, "pair-open").classList).toContain("open");
  });

  it("is highlighted while the sidebar's window shows one of its pages", async () => {
    const { target } = await render(spaceWithPairs());

    expect(row(target, "pair-open").classList).toContain("active");
    expect(item(target, "pair-open").getAttribute("aria-selected")).toBe("true");
    expect(row(target, "pair-closed").classList).not.toContain("active");
  });

  it("opens the pair tiled on the sidebar's screen on a click", async () => {
    const { target, channel } = await render(spaceWithPairs());

    click(row(target, "pair-closed"));

    expect(channel.sent).toEqual([
      { type: "openSplitPair", pairId: "pair-closed", area: expect.objectContaining({ width: expect.any(Number), height: expect.any(Number) }) },
    ]);
  });

  it("opens the pair on Enter on the focused row", async () => {
    const { target, channel } = await render(spaceWithPairs());

    press(item(target, "pair-closed"), "Enter");

    expect(channel.sent.map((r) => r.type)).toEqual(["openSplitPair"]);
  });

  it("closes both pages' tabs with its close button, “Close split pair”, and keeps the pair", async () => {
    const { target, channel } = await render(spaceWithPairs());

    click(button(target, "pair-open", "Close split pair"));

    expect(channel.sent).toEqual([
      { type: "closeEntryTab", entryId: "pair-docs" },
      { type: "closeEntryTab", entryId: "pair-mail" },
    ]);
    expect(button(target, "pair-closed", "Close split pair")).toBeNull();
  });
});

describe("a pinned split pair with a page moved away", () => {
  it("shows its name in italics with the drift arrow", async () => {
    const { target } = await render(spaceWithPairs(driftedPair()));

    expect(item(target, "pair-open").classList).toContain("drifted");
    expect(row(target, "pair-open").querySelector(".title")?.textContent).toBe("Docs + Mail");
    expect(row(target, "pair-open").querySelector(".drift-marker")?.getAttribute("title")).toBe("Moved away from the pinned page");
  });

  it("takes back only the page that moved with “Back to the pinned pages”", async () => {
    const { target, channel } = await render(spaceWithPairs(driftedPair()));

    click(button(target, "pair-open", "Back to the pinned pages"));

    expect(channel.sent).toEqual([{ type: "takeBackEntry", entryId: "pair-mail" }]);
  });

  it("shows no such button while no page moved", async () => {
    const { target } = await render(spaceWithPairs());

    expect(button(target, "pair-open", "Back to the pinned pages")).toBeNull();
    expect(row(target, "pair-open").querySelector(".drift-marker")).toBeNull();
  });
});
