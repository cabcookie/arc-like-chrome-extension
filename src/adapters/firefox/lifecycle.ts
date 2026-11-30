// The browser's report of why the background script started (ARC-32).

import type { LifecycleAdapter, StartReport } from "../../core/adapter";
import { firefox } from "./firefox";

/** runtime.onInstalled's reasons; an update of a shared module says nothing about tabs. */
const INSTALLED: Record<string, StartReport | undefined> = {
  install: "installed",
  update: "updated",
  // Firefox updated itself, so it restarted.
  browser_update: "browserStarted",
};

export class FirefoxLifecycle implements LifecycleAdapter {
  onStarted(listener: (report: StartReport) => void): void {
    firefox.runtime.onInstalled.addListener(({ reason }) => {
      const report = INSTALLED[reason];
      if (report) listener(report);
    });
    firefox.runtime.onStartup.addListener(() => listener("browserStarted"));
  }
}
