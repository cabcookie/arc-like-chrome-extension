import { describe, expect, it } from "vitest";
import { settled, tabsStarted } from "./tabs-started";

// Principle 5: every sidebar action responds within 100 ms on a list of 500
// entries. Measured against the fake adapter, so this is the core's own share.
const BUDGET_MS = 100;

describe("with 500 open tabs", () => {
  it(`updates the list in under ${BUDGET_MS} ms after each kind of tab event`, async () => {
    const bound = new Set<number>();
    const { tabs, browser, work, home } = await tabsStarted({ bound });
    for (let i = 0; i < 500; i++) {
      const tab = browser.add(`https://example.com/${i}`, i % 5 === 0 ? home.containerId : work.containerId);
      if (i % 7 === 0) bound.add(tab.id);
    }
    await settled();
    expect(tabs.list().length).toBeGreaterThan(300);

    const events: [string, () => void][] = [
      ["create", () => void browser.add("https://example.com/new", work.containerId)],
      ["update", () => browser.update(250, { title: "Changed", url: "https://example.com/changed" })],
      ["move", () => browser.move(300, 2, 0)],
      ["remove", () => browser.close(400)],
    ];
    for (const [name, event] of events) {
      const start = performance.now();
      event();
      await settled();
      tabs.list();
      expect(performance.now() - start, name).toBeLessThan(BUDGET_MS);
    }
  });
});
