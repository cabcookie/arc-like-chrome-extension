// The setup page's own words (ARC-41); the steps carry theirs in steps.ts.
// Every word is listed in docs/design/setup.md.

export const WORDS = {
  title: "Set up Firefox for Browse-like-with-Arc",
  intro:
    "A few of Firefox's own settings give it Arc's layout. This page changes none of them: you make each change yourself, and you can skip any step.",
  stepCount: "Step {n} of {total}",
  next: "Next",
  skip: "Skip setup",
  done: "You're all set",
  skipped: "Setup skipped",
  reopen:
    "To open this guide again, type about:addons in the address bar, choose Browse-like-with-Arc, then Preferences (Options on Windows), and click “Open the setup guide”. You can close this tab now.",
} as const;

/** "Step 2 of 5". */
export const stepCount = (n: number, total: number): string =>
  WORDS.stepCount.replace("{n}", String(n)).replace("{total}", String(total));
