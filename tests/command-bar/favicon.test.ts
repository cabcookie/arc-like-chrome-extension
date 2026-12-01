// @vitest-environment happy-dom
import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";
import CommandBar from "../../src/command-bar/CommandBar.svelte";
import type { SearchResult } from "../../src/core/visits/search";
import { mountAlone, type } from "../sidebar/mount";
import { FakeBarChannel, settle } from "./fake-bar-channel";

// ARC-103: each result row shows the favicon its result carries (ARC-100), as
// frames 27 and 28 draw it, and the title's first letter when it has none,
// when its image fails to load, or when it is not a data: image (ARC-68).

const ICON = "data:image/png;base64,QUJD";

const withIcon: SearchResult = {
  kind: "tab",
  tabId: 12,
  title: "Club news",
  url: "https://example.org/club/news",
  opens: "focusTab",
  favIconUrl: ICON,
};
const withoutIcon: SearchResult = {
  kind: "page",
  title: "Training times for the club",
  url: "https://example.org/club/training",
  opens: "openPage",
};
const webIcon: SearchResult = { ...withIcon, tabId: 13, favIconUrl: "https://example.org/favicon.ico" };

async function rowsFor(results: SearchResult[]) {
  const channel = new FakeBarChannel();
  channel.answer = () => results;
  const mounted = mountAlone(CommandBar, { channel, mac: false, onclose: () => undefined });
  await settle();
  type(mounted.$<HTMLInputElement>("input")!, "club");
  await settle();
  return mounted.$$('[role="option"]');
}

describe("a command bar result row", () => {
  it("shows its result's favicon before the title, as the sidebar's 16 px favicon", async () => {
    const [row] = await rowsFor([withIcon]);

    const icon = row?.querySelector<HTMLImageElement>("img.favicon");
    expect(icon?.getAttribute("src")).toBe(ICON);
    expect(row?.firstElementChild).toBe(icon);
    expect(row?.textContent?.replace(/\s+/g, " ").trim()).toBe("Club news example.org/club/news Open tab");
  });

  it("shows the title's first letter when its result has no favicon", async () => {
    const [row] = await rowsFor([withoutIcon]);

    expect(row?.querySelector("img")).toBeNull();
    expect(row?.querySelector(".favicon.letter")?.textContent).toBe("T");
  });

  it("falls back to the title's first letter when its favicon fails to load", async () => {
    const [row] = await rowsFor([withIcon]);
    expect(row?.querySelector("img.favicon")).not.toBeNull();

    row?.querySelector("img.favicon")?.dispatchEvent(new Event("error"));
    flushSync();

    expect(row?.querySelector("img")).toBeNull();
    expect(row?.querySelector(".favicon.letter")?.textContent).toBe("C");
  });

  it("loads no favicon from the web: one that is not a data: image shows as the letter", async () => {
    const [row] = await rowsFor([webIcon]);

    expect(row?.querySelector("img")).toBeNull();
    expect(row?.querySelector(".favicon.letter")?.textContent).toBe("C");
  });

  it("keeps the search icon on the last line", async () => {
    const rows = await rowsFor([withIcon]);

    const last = rows.at(-1);
    expect(last?.querySelector(".icon svg")).not.toBeNull();
    expect(last?.querySelector(".favicon")).toBeNull();
  });
});
