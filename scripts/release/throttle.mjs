// A throttled beta signing (ARC-65, ARC-66). addons.mozilla.org grants a
// signing key 24
// submissions a day, 10 an hour and 3 a minute (docs/releases.md); a
// submission over a limit is refused with "Request was throttled. Expected
// available in N seconds." sign.mjs reads the wait from web-ext's output and
// fails the run with a message that says how long it lasts, that nothing was
// published, and to re-run the failed job after it.

const THROTTLED = /Request was throttled\. Expected available in (\d+) seconds?/;

/** The seconds addons.mozilla.org asks to wait, or null when `output` holds no throttle. */
export const throttleWait = (output) => {
  const match = THROTTLED.exec(output);
  return match ? Number(match[1]) : null;
};

/** When a throttle of `seconds` from `now` lifts, rounded up to the minute. */
export const throttleEnd = (seconds, now) => new Date(Math.ceil((now.getTime() + seconds * 1000) / 60_000) * 60_000);

const duration = (seconds) => {
  const minutes = Math.ceil(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
};

/** The message a run fails with when signing a beta was throttled for `seconds` at `now`. */
export const throttleMessage = ({ seconds, now }) => {
  const end = throttleEnd(seconds, now).toISOString().replace("T", " ").slice(0, 16);
  return (
    `sign: addons.mozilla.org throttled the signing; it accepts the next submission ` +
    `in ${duration(seconds)}, at ${end} UTC. Nothing was published; ` +
    "re-run the failed job after that time (docs/releases.md)."
  );
};
