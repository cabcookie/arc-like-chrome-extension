import { afterAll, beforeAll, expect, it } from "vitest";
import { extensionUrl, startFirefox, type Firefox, type Page } from "./harness";

// The options page's part 5 in a real Firefox (ARC-92): its Experimental
// features switch turns the flags on, and the clean-up drop-down, shown once
// they are, changes the core's period.
let firefox: Firefox;
let options: Page;

beforeAll(async () => {
  firefox = await startFirefox();
  options = await firefox.openTab(extensionUrl("options.html"));
});

afterAll(() => firefox?.close());

/** Polls until the check returns a value, for up to five seconds. */
async function eventually<T>(check: () => Promise<T | undefined>): Promise<T | undefined> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const value = await check();
    if (value !== undefined) return value;
    await new Promise((done) => setTimeout(done, 100));
  }
  return undefined;
}

const SWITCH = "document.querySelector('input[data-experimental-switch]')";
const CLEAN_UP = "document.querySelector('select[data-clean-up]')";

it("turns the experimental flags on with the switch, and then shows the clean-up and Forget visited pages", async () => {
  const ready = await eventually(() => options.evaluate<true | undefined>(`${SWITCH}.disabled === false || undefined`));
  expect(ready).toBe(true);
  expect(await options.evaluate(`${SWITCH}.checked`)).toBe(false);
  expect(await options.evaluate(`${CLEAN_UP}.closest('[hidden]') !== null`)).toBe(true);
  expect(
    await options.evaluate("[...document.querySelectorAll('[data-feature-list] [data-feature-name]')].map((e) => e.textContent)"),
  ).toEqual(["Command bar", "Temporary tab clean-up", "Split pairs"]);

  await options.evaluate(`${SWITCH}.click()`);

  expect(
    await eventually(async () => {
      const { on } = (await firefox.sendToCore({ type: "experimentalSetting" })) as { on: boolean };
      return on ? true : undefined;
    }),
  ).toBe(true);
  expect(await options.evaluate(`${CLEAN_UP}.closest('[hidden]') === null`)).toBe(true);
  expect(await options.evaluate("document.querySelector('[data-forget-visited]').closest('[hidden]') === null")).toBe(true);
});

it("changes the core's clean-up period from the drop-down, at once", async () => {
  expect(await firefox.sendToCore({ type: "cleanUpPeriod" })).toEqual({ period: "7d" });
  expect(await options.evaluate(`${CLEAN_UP}.value`)).toBe("7d");

  await options.evaluate(`(() => {
    const select = ${CLEAN_UP};
    select.value = "12h";
    select.dispatchEvent(new Event("change"));
  })()`);

  expect(
    await eventually(async () => {
      const { period } = (await firefox.sendToCore({ type: "cleanUpPeriod" })) as { period: string };
      return period === "12h" ? period : undefined;
    }),
  ).toBe("12h");
});
