// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import NewTabPage from "../../src/entrypoints/newtab/NewTabPage.svelte";
import type { SearchResult } from "../../src/core/visits/search";
import { mountAlone, press, type } from "../sidebar/mount";
import { FakeNewTabChannel, settle } from "./fake-bar-channel";

// The extension's new tab page (ARC-95, choice 29, frame 30): the command bar
// alone on an empty page while the command bar is on, and an empty page while
// it is off, as Firefox's own new tab page looks with its address bar focused.

const tab: SearchResult = { kind: "tab", tabId: 12, title: "Club news", url: "https://example.org/club/news", opens: "focusTab" };

async function page({ on = true, closes = true } = {}) {
  const channel = new FakeNewTabChannel();
  channel.state = { on, space: "Work", engine: "DuckDuckGo" };
  channel.closes = closes;
  channel.answer = () => [tab];
  const mounted = mountAlone(NewTabPage, { channel, mac: false });
  await settle();
  const field = () => mounted.$<HTMLInputElement>("input");
  return { ...mounted, channel, field };
}

describe("the new tab page while the command bar is on", () => {
  it("shows the command bar alone, its field with the keyboard", async () => {
    const { $, field } = await page();

    expect($('[role="dialog"]')?.getAttribute("aria-label")).toBe("Command bar");
    expect(field()?.placeholder).toBe("Search “Work” or enter an address");
    expect(document.activeElement).toBe(field());
  });

  it("asks to close its tab on Esc", async () => {
    const { channel, field } = await page();

    press(field(), "Escape");
    await settle();

    expect(channel.closeAsked).toBe(1);
  });

  it("empties the field and the list on Esc when its tab stays, as the window's only tab", async () => {
    const { $$, channel, field } = await page({ closes: false });
    type(field(), "club");
    await settle();
    expect($$('[role="option"]')).toHaveLength(2);

    press(field(), "Escape");
    await settle();

    expect(channel.closeAsked).toBe(1);
    expect(field()?.value).toBe("");
    expect($$('[role="option"]')).toEqual([]);
    expect(document.activeElement).toBe(field());
  });

  it("opens the result on Enter and leaves the tab to the core, asking to close nothing", async () => {
    const { channel, field } = await page();
    type(field(), "club");
    await settle();

    press(field(), "Enter");
    await settle();

    expect(channel.opened).toEqual([{ kind: "tab", tabId: 12 }]);
    expect(channel.closeAsked).toBe(0);
  });
});

describe("the new tab page while the command bar is off", () => {
  it("is empty: no field, no line, so Firefox's address bar keeps the keyboard", async () => {
    const { target, field } = await page({ on: false });

    expect(field()).toBeNull();
    expect(target.textContent?.trim()).toBe("");
  });
});
