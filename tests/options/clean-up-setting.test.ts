// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { showCleanUpSetting } from "../../src/entrypoints/options/clean-up-setting";
import { fakeCore, loadOptionsPage, settle, text } from "./fake-core";

// ARC-92, frames 32 and 33, choices 36 and 37: the clean-up period on the
// options page, a drop-down that takes effect at once.

beforeEach(loadOptionsPage);

const select = () => document.querySelector<HTMLSelectElement>("select[data-clean-up]")!;

describe("the clean-up period on the options page", () => {
  it("is a drop-down labelled as the design doc says, with its four periods in order", async () => {
    await showCleanUpSetting(document, fakeCore().send);

    expect(text(select().labels?.[0])).toBe("Close unused temporary tabs");
    expect([...select().options].map((option) => [option.value, text(option)])).toEqual([
      ["12h", "After 12 hours"],
      ["24h", "After 24 hours"],
      ["7d", "After 7 days"],
      ["off", "Never"],
    ]);
  });

  it("has the design doc's grey line under it, which names Recently Closed Tabs and History", async () => {
    await showCleanUpSetting(document, fakeCore().send);

    expect(text(document.querySelector("[data-clean-up-note]"))).toBe(
      "A temporary tab you have not looked at for that long closes on its own; the time runs on while Firefox is closed. Pinned tabs, the tab you are looking at and tabs playing sound stay open. Firefox lists closed tabs in History, under Recently Closed Tabs.",
    );
    expect(document.querySelector("[data-clean-up-note]")?.classList.contains("note")).toBe(true);
  });

  it("shows After 7 days before the core answers, and the core's period once it has", async () => {
    // happy-dom 21 reads select.value off by one before a change, so the
    // markup's default is read from the attribute that sets it.
    expect(select().querySelector("option[selected]")?.getAttribute("value")).toBe("7d");

    await showCleanUpSetting(document, fakeCore({ period: "off" }).send);

    expect(select().value).toBe("off");
    expect(select().disabled).toBe(false);
  });

  it("sets the core's period as soon as another is chosen, with no Save button", async () => {
    const core = fakeCore();
    await showCleanUpSetting(document, core.send);

    select().value = "12h";
    select().dispatchEvent(new Event("change"));
    await settle();
    select().value = "off";
    select().dispatchEvent(new Event("change"));
    await settle();

    expect(core.sent.slice(1)).toEqual([
      { type: "setCleanUpPeriod", period: "12h" },
      { type: "setCleanUpPeriod", period: "off" },
    ]);
    expect(core.current.period).toBe("off");
    expect([...document.querySelectorAll("button")].map((button) => text(button))).not.toContain("Save");
  });
});
