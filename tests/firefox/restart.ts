// The restart check of the harness's reloadExtension() (ARC-83). A test that
// checks what the core does after it starts again proves something only when
// the background script really started again, so the harness compares the
// background script's performance.timeOrigin before and after the reload.

/** Throws unless the background script after the reload started later than the one before. */
export function checkRestarted(before: number, after: number | undefined): void {
  if (after === undefined || !(after > before)) {
    throw new Error(
      `The extension's background script did not restart: it started at ${before} before the reload and at ${after} after it`,
    );
  }
}
