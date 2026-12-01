import { describe, expect, it } from "vitest";
import { ExperimentalFlags } from "../../src/core/experimental/flags";
import { FakeBrowser, FakeAdapter } from "./fake-browser";

// ARC-80: features behind flags, off by default, and one switch that turns
// every experimental feature on at once (GENESIS.md, requirement 13).
const registry = [{ id: "trial", name: "Trial", description: "A feature on trial." }];

async function started(browser = new FakeBrowser()) {
  const flags = new ExperimentalFlags(new FakeAdapter(browser).storage, registry);
  await flags.start();
  return flags;
}

describe("experimental flags", () => {
  it("are off by default", async () => {
    const flags = await started();

    expect(flags.switchedOn()).toBe(false);
    expect(flags.isOn("trial")).toBe(false);
  });

  it("are on once the switch is on, and off again once it is off", async () => {
    const flags = await started();

    await flags.setSwitch(true);
    expect(flags.switchedOn()).toBe(true);
    expect(flags.isOn("trial")).toBe(true);

    await flags.setSwitch(false);
    expect(flags.isOn("trial")).toBe(false);
  });

  it("keep an unknown feature off, even with the switch on", async () => {
    const flags = await started();
    await flags.setSwitch(true);

    expect(flags.isOn("unknown")).toBe(false);
  });

  it("store the switch, so a new start reads it", async () => {
    const browser = new FakeBrowser();
    await (await started(browser)).setSwitch(true);

    expect(browser.storage.get("experimental")).toEqual({ version: 1, on: true });
    expect((await started(browser)).isOn("trial")).toBe(true);
  });

  it("read an unreadable stored switch as off", async () => {
    const browser = new FakeBrowser();
    browser.storage.set("experimental", { version: 1, on: "yes" });

    expect((await started(browser)).switchedOn()).toBe(false);
  });

  it("tell a subscriber when the switch changes, and only then", async () => {
    const flags = await started();
    const heard: boolean[] = [];
    flags.onChange((on) => heard.push(on));

    await flags.setSwitch(true);
    await flags.setSwitch(true);
    await flags.setSwitch(false);

    expect(heard).toEqual([true, false]);
  });

  it("list the features with their descriptions", async () => {
    const flags = await started();

    expect(flags.features()).toEqual(registry);
  });
});
