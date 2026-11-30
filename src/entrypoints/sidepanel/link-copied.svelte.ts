// "Link copied" (ARC-50, frame 6 of the mock-up, choice 7 in ARC-35): shown
// for 2 seconds after a copy, from the copy button or the core's linkCopied
// report after ⌥⇧C. A new copy starts the 2 seconds again. The panel shows
// only copies made while it is open: the core sends no earlier report.

/** How long the confirmation stays. */
export const LINK_COPIED_MS = 2_000;

export class LinkCopied {
  /** Whether the confirmation shows now. */
  shown = $state(false);
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** Shows the confirmation, for 2 seconds from now. */
  show(): void {
    clearTimeout(this.timer);
    this.shown = true;
    this.timer = setTimeout(() => (this.shown = false), LINK_COPIED_MS);
  }

  /** Stops the timer, when the panel goes. */
  stop(): void {
    clearTimeout(this.timer);
  }
}
