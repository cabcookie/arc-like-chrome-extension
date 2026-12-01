// The core's reports to the open option pages (ARC-97): each page connects
// when it opens, and gets every report from then on until it closes.

import type { SidebarPort } from "./adapter";
import type { VisitedPagesChangedReport } from "./visits/messages";

/** Every report the core sends an options page. */
export type OptionsReport = VisitedPagesChangedReport;

export class OptionsReports {
  private readonly ports = new Set<SidebarPort>();

  /** An options page connected: it gets every report until it closes. */
  connect(port: SidebarPort): void {
    this.ports.add(port);
    port.onDisconnect(() => this.ports.delete(port));
  }

  /** Posts a report at once to every options page open now. */
  report(message: OptionsReport): void {
    for (const port of this.ports) port.post(message);
  }
}
