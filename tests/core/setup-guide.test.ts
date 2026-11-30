import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter, FakeBrowser } from "./fake-browser";

// ARC-41: the guided setup opens once after a fresh install, and not when the
// extension updates or Firefox starts.

/** Lets Firefox's start report, which comes after the script's first run, arrive. */
const reportArrived = () => new Promise((resolve) => setTimeout(resolve, 10));

describe("the setup guide", () => {
  it("opens after a fresh install", async () => {
    const browser = new FakeBrowser();
    await startCore(new FakeAdapter(browser));
    await reportArrived();

    expect(browser.setupGuidesOpened).toBe(1);
  });

  it("does not open when the extension updates while Firefox runs", async () => {
    const browser = new FakeBrowser();
    await startCore(new FakeAdapter(browser));
    await reportArrived();
    browser.reloadExtension();

    await startCore(new FakeAdapter(browser));
    await reportArrived();

    expect(browser.setupGuidesOpened).toBe(1);
  });

  it("does not open when Firefox starts", async () => {
    const browser = new FakeBrowser();
    browser.restart();

    await startCore(new FakeAdapter(browser));
    await reportArrived();

    expect(browser.setupGuidesOpened).toBe(0);
  });
});
