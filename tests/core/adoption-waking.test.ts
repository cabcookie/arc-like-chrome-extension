import { describe, expect, it } from "vitest";
import { Spaces } from "../../src/core/spaces/spaces";
import { Adoption } from "../../src/core/tabs/adoption";
import { settled } from "./adoption-started";
import { FakeAdapter } from "./fake-browser";

// ARC-108: a tab that opens while the background script was suspended wakes
// it with its tabs.onCreated, which arrives before Adoption has read its
// settings. The events wait for start() instead of being dropped.

/** Adoption constructed with the Space Work active, but not started yet. */
async function adoptionWaking({ adoptTabs = true } = {}) {
  const adapter = new FakeAdapter();
  const spaces = new Spaces(adapter);
  await spaces.start();
  const work = await spaces.create({ name: "Work", color: "blue" });
  if (!adoptTabs) adapter.browser.storage.set("settings", { version: 1, adoptTabs: false });
  const adoption = new Adoption(adapter, spaces);
  return { browser: adapter.browser.tabList, adoption, work };
}

describe("adopting a tab whose events came before start()", () => {
  it("reopens a tab created with its page in the active Space", async () => {
    const { browser, adoption, work } = await adoptionWaking();
    const original = browser.add("https://example.com/", undefined);

    await adoption.start();
    await settled();

    expect([...browser.open.values()]).toEqual([
      expect.objectContaining({ url: "https://example.com/", containerId: work.containerId }),
    ]);
    expect(browser.open.has(original.id)).toBe(false);
  });

  it("reopens a tab that opened blank and got its page before start(), as a link from another app does", async () => {
    const { browser, adoption, work } = await adoptionWaking();
    const original = browser.add("about:blank", undefined);
    browser.update(original.id, { url: "https://example.com/" });

    await adoption.start();
    await settled();

    expect([...browser.open.values()]).toEqual([
      expect.objectContaining({ url: "https://example.com/", containerId: work.containerId }),
    ]);
  });

  it("leaves the tab where it is when adoption is turned off", async () => {
    const { browser, adoption } = await adoptionWaking({ adoptTabs: false });
    const original = browser.add("https://example.com/", undefined);

    await adoption.start();
    await settled();

    expect([...browser.open.values()]).toEqual([expect.objectContaining({ id: original.id, containerId: undefined })]);
  });

  it("does not reopen a tab the user closed before start()", async () => {
    const { browser, adoption } = await adoptionWaking();
    const original = browser.add("https://example.com/", undefined);
    browser.close(original.id);

    await adoption.start();
    await settled();

    expect(browser.open.size).toBe(0);
  });
});
