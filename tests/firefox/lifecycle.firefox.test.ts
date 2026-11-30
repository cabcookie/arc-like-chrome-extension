import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { startFirefox } from "./harness";

// Every Firefox test file starts its own Firefox in a fresh profile, and
// closing it leaves nothing behind (ARC-3).
it("starts Firefox headless in a fresh profile and closes it without a trace", async () => {
  const first = await startFirefox();
  const second = await startFirefox();
  try {
    expect(first.profile).not.toBe(second.profile);
    expect(existsSync(first.profile)).toBe(true);
    expect(first.running).toBe(true);
  } finally {
    await first.close();
    await second.close();
  }
  expect(first.running).toBe(false);
  expect(existsSync(first.profile)).toBe(false);
  expect(existsSync(second.profile)).toBe(false);
});
