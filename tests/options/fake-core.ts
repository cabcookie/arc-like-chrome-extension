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
}

/** A fake core: it records every message and answers the options page's requests from its state. */
export function fakeCore(state: FakeCoreState = {}) {
  const current = {
    period: state.period ?? "7d",
    experimental: state.experimental ?? false,
    features: state.features ?? [],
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
      case "experimentalFeatures":
        return Promise.resolve(current.features.map((feature) => ({ ...feature })));
      default:
        return Promise.resolve(undefined);
    }
  };
  return { send, sent, current };
}

/** The element's text with its white space folded, as a user reads it. */
export const text = (element: Element | null | undefined) => element?.textContent?.replace(/\s+/g, " ").trim();
