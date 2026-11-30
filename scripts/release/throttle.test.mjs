// Tests of how a throttled beta signing says so (ARC-65, ARC-66): addons.mozilla.org
// answers a submission over its limits with "Request was throttled. Expected
// available in N seconds.", and the run fails with the wait and what to do.
import assert from "node:assert/strict";
import { test } from "node:test";

import { throttleMessage, throttleWait } from "./throttle.mjs";

// web-ext's output in Beta run 46480901789, on 2026-11-30.
const OUTPUT = `WebExtError: Submission failed (2): Unknown Error
{
  "detail": "Request was throttled. Expected available in 61124 seconds."
}`;

test("the wait is read from addons.mozilla.org's answer, in seconds", () => {
  assert.equal(throttleWait(OUTPUT), 61124);
  assert.equal(throttleWait('"detail": "Request was throttled. Expected available in 1 second."'), 1);
  assert.equal(throttleWait("WebExtError: Submission failed (2): Unknown Error"), null);
  assert.equal(throttleWait(""), null);
});

const at = new Date("2026-11-30T18:08:18Z");

test("a throttled beta says how long to wait, that nothing was published, and to re-run the job", () => {
  const message = throttleMessage({ seconds: 61124, now: at });
  assert.match(message, /addons\.mozilla\.org throttled the signing/);
  assert.match(message, /in 16 h 59 min, at 2026-12-01 11:08 UTC/);
  assert.match(message, /Nothing was published/);
  assert.match(message, /re-run the failed job after that time \(docs\/releases\.md\)/);
});

test("the time the throttle lifts is rounded up to the minute", () => {
  assert.match(throttleMessage({ seconds: 42, now: new Date("2026-11-30T18:08:00Z") }), /in 1 min, at 2026-11-30 18:09 UTC/);
  assert.match(throttleMessage({ seconds: 7200, now: new Date("2026-11-30T18:00:00Z") }), /in 2 h 0 min, at 2026-11-30 20:00 UTC/);
});
