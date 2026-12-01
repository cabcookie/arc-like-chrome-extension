import { readFileSync } from "node:fs";

// The options page as it ships, and a fake core that answers its requests
// (ARC-60, ARC-92), for the options page's unit tests.

const page = readFileSync("src/entrypoints/options/index.html", "utf8");

/** Puts the options page's markup into the test's document. */
export function loadOptionsPage(): void {
  document.documentElement.innerHTML = page.replace(/^<!doctype html>/i, "");
}

export const settle = () => new Promise((done) => setTimeout(done, 0));

export interface FakeCoreState {
  period?: string;
  experimental?: boolean;
  features?: { id: string; name: string; description: string }[];
  /** Whether any Space's list of visited pages holds a page (ARC-97). */
  held?: boolean;
}

/** A fake core: it records every message and answers the options page's requests from its state. */
export function fakeCore(state: FakeCoreState = {}) {
  const current = {
    period: state.period ?? "7d",
    experimental: state.experimental ?? false,
    features: state.features ?? [],
    held: state.held ?? false,
  };
  const sent: unknown[] = [];
  const send = (message: unknown): Promise<unknown> => {
    sent.push(message);
    const m = message as { type: string; period?: string; on?: boolean };
    switch (m.type) {
      case "cleanUpPeriod":
        return Promise.resolve({ period: current.period });
      case "setCleanUpPeriod":
        current.period = m.period!;
        return Promise.resolve(undefined);
      case "experimentalSetting":
        return Promise.resolve({ on: current.experimental });
      case "setExperimental":
        current.experimental = m.on!;
        return Promise.resolve(undefined);
      case "visitedPagesHeld":
        return Promise.resolve({ held: current.held });
      case "forgetVisitedPages":
        current.held = false;
        return Promise.resolve(undefined);
      case "experimentalFeatures":
        return Promise.resolve(current.features.map((feature) => ({ ...feature })));
      default:
        return Promise.resolve(undefined);
    }
  };
  const listeners: ((report: unknown) => void)[] = [];
  /** Registers the page's listener for the core's reports, as onCoreReport does. */
  const onReport = (listener: (report: unknown) => void) => void listeners.push(listener);
  /** The core sends a report to the open option pages. */
  const report = (message: unknown) => listeners.forEach((listener) => listener(message));
  return { send, sent, current, onReport, report };
}

/** The element's text with its white space folded, as a user reads it. */
export const text = (element: Element | null | undefined) => element?.textContent?.replace(/\s+/g, " ").trim();
