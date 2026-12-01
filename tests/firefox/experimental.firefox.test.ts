import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox } from "./harness";

// The switch "Experimental features" in a real Firefox (ARC-80): it is off
// after install, and once turned on it stays on after the extension restarts.
let firefox: Firefox;

beforeAll(async () => {
  firefox = await startFirefox();
});

afterAll(() => firefox?.close());

it("keeps the experimental features switch on after the extension restarts", async () => {
  expect(await firefox.sendToCore({ type: "experimentalSetting" })).toEqual({ on: false });

  await firefox.sendToCore({ type: "setExperimental", on: true });
  await firefox.reloadExtension();

  expect(await firefox.sendToCore({ type: "experimentalSetting" })).toEqual({ on: true });
});
