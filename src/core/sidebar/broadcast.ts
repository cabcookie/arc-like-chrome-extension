// Keeps every open sidebar panel up to date without polling (ARC-33): a panel
// connects, gets the whole state at once, and again after every change. A
// burst of changes, such as a window of tabs restoring, sends the state once.
// The core's reports (ARC-46) go over the same ports, to the panels open now.

import type { SidebarPort } from "../adapter";
import type { SidebarReport } from "./channel";
import type { SidebarState } from "./state";

/** What the core posts to a panel. */
export interface SidebarStateMessage {
  type: "sidebarState";
  state: SidebarState;
}

export class SidebarBroadcast {
  private readonly ports = new Set<SidebarPort>();
  private scheduled = false;

  /** `read` gives the state as it is now, once the core has started. */
  constructor(private readonly read: () => Promise<SidebarState>) {}

  /** A panel connected: it gets the state now, and after every change until it closes. */
  connect(port: SidebarPort): void {
    this.ports.add(port);
    port.onDisconnect(() => this.ports.delete(port));
    void this.send([port]);
  }

  /** Something the sidebar shows may have changed: send the state once the burst is over. */
  changed(): void {
    if (this.scheduled || this.ports.size === 0) return;
    this.scheduled = true;
    setTimeout(() => {
      this.scheduled = false;
      void this.send([...this.ports]);
    }, 0);
  }

  /** Posts a report at once to every panel open now; a panel that opens later never gets it. */
  report(message: SidebarReport): void {
    for (const port of this.ports) port.post(message);
  }

  private async send(ports: SidebarPort[]): Promise<void> {
    let message: SidebarStateMessage;
    try {
      message = { type: "sidebarState", state: await this.read() };
    } catch (error) {
      console.warn("Browse-like-with-Arc: the sidebar's state could not be read", error);
      return;
    }
    for (const port of ports) {
      // A panel that closed in the meantime is gone from the set.
      if (this.ports.has(port)) port.post(message);
    }
  }
}
